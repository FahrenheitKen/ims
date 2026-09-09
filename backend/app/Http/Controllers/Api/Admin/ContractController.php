<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Contract;
use App\Models\Investor;
use App\Services\ActivityService;
use App\Services\InvestmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContractController extends Controller
{
    public function __construct(private InvestmentService $investmentService) {}

    /**
     * List all contracts, optionally filtered by investor or status.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Contract::with('investor:id,investor_id,first_name,second_name,last_name,prefix');

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('contract_id', 'like', "%{$search}%")
                    ->orWhereHas('investor', function ($iq) use ($search) {
                        $iq->where('first_name', 'like', "%{$search}%")
                            ->orWhere('second_name', 'like', "%{$search}%")
                            ->orWhere('last_name', 'like', "%{$search}%")
                            ->orWhere('investor_id', 'like', "%{$search}%");
                    });
            });
        }

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($investorId = $request->input('investor_id')) {
            $query->where('investor_id', $investorId);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $contracts = $query->orderByDesc('created_at')
            ->paginate($perPage);

        return response()->json($contracts);
    }

    /**
     * Show a single contract with its schedules.
     */
    public function show(Contract $contract): JsonResponse
    {
        $contract->load([
            'investor:id,investor_id,first_name,second_name,last_name,prefix,phone,email',
            'payoutSchedules' => fn ($q) => $q->orderBy('due_date'),
            'payoutSchedules.paymentAllocations.payment',
            'investmentTransactions',
        ]);

        return response()->json([
            'contract' => $contract,
            'summary' => [
                'total_invested' => (float) $contract->total_invested,
                'interest_rate' => (float) $contract->interest_rate,
                'monthly_payout' => (float) $contract->monthly_payout,
                'remaining_months' => $contract->remaining_months,
                'total_paid' => (float) $contract->payoutSchedules->sum('paid_amount'),
                'total_expected' => (float) $contract->payoutSchedules->sum('expected_amount'),
                'total_overdue' => (float) $contract->payoutSchedules
                    ->where('status', 'overdue')
                    ->sum(fn ($s) => (float) $s->expected_amount - (float) $s->paid_amount),
            ],
        ]);
    }

    /**
     * Create a new parallel contract for an investor.
     */
    public function store(Request $request, Investor $investor): JsonResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:25000',
            'start_date' => 'nullable|date',
            'custom_interest_rate' => 'nullable|numeric|min:0|max:100',
        ]);

        $customRate = !empty($validated['custom_interest_rate'])
            ? $validated['custom_interest_rate'] / 100
            : null;

        $contract = $this->investmentService->createNewContract(
            $investor,
            $validated['amount'],
            $validated['start_date'] ?? null,
            $customRate
        );

        ActivityService::log(
            $request->user()->id,
            $investor->id,
            'new_contract',
            "New parallel contract {$contract->contract_id} created with investment of {$validated['amount']}"
        );

        return response()->json($contract->fresh()->load('investor:id,investor_id,first_name,second_name,last_name'), 201);
    }

    /**
     * Update a contract's invested amount, rate, and/or start date, then recalculate.
     */
    public function update(Request $request, Contract $contract): JsonResponse
    {
        $validated = $request->validate([
            'total_invested' => 'required|numeric|min:25000',
            'interest_rate' => 'required|numeric|min:0|max:100',
            'start_date' => 'required|date',
        ]);

        $amount = (float) $validated['total_invested'];
        $rate = (float) $validated['interest_rate'] / 100;
        $start = \Carbon\Carbon::parse($validated['start_date']);
        $end = $start->copy()->addYear();
        $monthlyPayout = InvestmentService::calculateMonthlyPayout($amount, $rate);

        $contract->update([
            'total_invested' => $amount,
            'interest_rate' => $rate,
            'monthly_payout' => $monthlyPayout,
            'start_date' => $start,
            'end_date' => $end,
        ]);

        // Rebuild payout schedules: delete unpaid ones and regenerate
        $contract->payoutSchedules()
            ->whereIn('status', ['pending', 'overdue'])
            ->each(function ($schedule) {
                $schedule->paymentAllocations()->delete();
                $schedule->delete();
            });

        $remaining = 12 - $contract->payoutSchedules()->count();
        if ($remaining > 0) {
            $lastSchedule = $contract->payoutSchedules()->orderByDesc('due_date')->first();
            $nextStart = $lastSchedule ? \Carbon\Carbon::parse($lastSchedule->due_date) : $start;
            $this->investmentService->generateScheduleEntries($contract->investor, $nextStart, $remaining, $monthlyPayout, $contract);
        }

        $this->investmentService->updateInvestorAggregates($contract->investor);

        ActivityService::log(
            $request->user()->id,
            $contract->investor_id,
            'contract_edited',
            "Contract {$contract->contract_id} updated: amount={$amount}, rate={$validated['interest_rate']}%"
        );

        return response()->json($contract->fresh()->load('investor:id,investor_id,first_name,second_name,last_name'));
    }

    /**
     * Hard-delete a contract and all associated records.
     */
    public function destroy(Request $request, Contract $contract): JsonResponse
    {
        $investorId = $contract->investor_id;
        $contractLabel = $contract->contract_id;

        \Illuminate\Support\Facades\DB::transaction(function () use ($contract) {
            // Delete allocations via payout schedules
            $payoutIds = $contract->payoutSchedules()->pluck('id');
            \App\Models\PaymentAllocation::whereIn('payout_schedule_id', $payoutIds)->delete();

            // Delete payout schedules
            $contract->payoutSchedules()->delete();

            // Delete investment transactions
            $contract->investmentTransactions()->delete();

            // Delete topup requests
            \App\Models\ContractTopupRequest::where('contract_id', $contract->id)->delete();

            // Delete the contract
            $contract->delete();
        });

        // Recalculate investor aggregates
        $investor = Investor::find($investorId);
        if ($investor) {
            $this->investmentService->updateInvestorAggregates($investor);
        }

        ActivityService::log(
            $request->user()->id,
            $investorId,
            'contract_deleted',
            "Contract {$contractLabel} permanently deleted"
        );

        return response()->json(['message' => 'Contract deleted successfully']);
    }

    /**
     * Renew a completed contract.
     */
    public function renew(Request $request, Investor $investor): JsonResponse
    {
        if ($investor->status !== 'completed') {
            return response()->json(['message' => 'Only completed contracts can be renewed'], 422);
        }

        $this->investmentService->renewContract($investor);

        ActivityService::log($request->user()->id, $investor->id, 'contract_renewed', 'Contract renewed for 12 months');

        return response()->json($investor->fresh());
    }

    /**
     * Get contracts for a specific investor.
     */
    public function investorContracts(Investor $investor): JsonResponse
    {
        $contracts = $investor->contracts()
            ->orderByDesc('created_at')
            ->get();

        return response()->json($contracts);
    }
}
