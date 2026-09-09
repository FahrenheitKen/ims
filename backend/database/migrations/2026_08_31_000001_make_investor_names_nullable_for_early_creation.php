<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('investors', function (Blueprint $table) {
            $table->string('first_name')->nullable()->change();
            $table->string('last_name')->nullable()->change();
        });
        // Also allow investors.created via password-first flow to have null start/end initially
        Schema::table('investors', function (Blueprint $table) {
            // Ensure investors can be created with minimal data; keep existing columns but make sure nullable checks pass via DB
        });
    }

    public function down(): void
    {
        Schema::table('investors', function (Blueprint $table) {
            $table->string('first_name')->nullable(false)->change();
            $table->string('last_name')->nullable(false)->change();
        });
    }
};
