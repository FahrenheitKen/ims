<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('investors', function (Blueprint $table) {
            $table->string('id_number')->nullable()->change();
            $table->string('phone')->nullable()->change();
            $table->string('address')->nullable()->change();
            $table->string('city')->nullable()->change();
            $table->string('other_phone')->nullable()->change();
            $table->string('tax_id')->nullable()->change();
            $table->string('next_of_kin_name')->nullable()->change();
            $table->string('next_of_kin_phone')->nullable()->change();
            $table->string('next_of_kin_relationship')->nullable()->change();
            $table->string('bank_name')->nullable()->change();
            $table->string('bank_account')->nullable()->change();
            $table->string('bank_branch')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('investors', function (Blueprint $table) {
            $table->string('id_number')->nullable(false)->change();
            $table->string('phone')->nullable(false)->change();
            $table->string('address')->nullable(false)->change();
            $table->string('city')->nullable(false)->change();
        });
    }
};
