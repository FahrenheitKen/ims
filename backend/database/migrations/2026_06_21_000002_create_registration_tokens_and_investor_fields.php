<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('registration_tokens', function (Blueprint $table) {
            $table->id();
            $table->string('email')->index();
            $table->string('token', 64)->unique();
            $table->string('country');
            $table->boolean('used')->default(false);
            $table->timestamp('expires_at');
            $table->timestamps();
        });

        Schema::create('phone_verifications', function (Blueprint $table) {
            $table->id();
            $table->string('phone', 20)->index();
            $table->string('code', 6);
            $table->boolean('verified')->default(false);
            $table->timestamp('expires_at');
            $table->timestamps();
        });

        Schema::table('investors', function (Blueprint $table) {
            $table->date('date_of_birth')->nullable()->after('last_name');
            $table->string('id_type')->nullable()->after('id_number');
            $table->boolean('phone_verified')->default(false)->after('phone');
            $table->boolean('id_verified')->default(false)->after('id_type');
            $table->boolean('address_verified')->default(false)->after('country');
            $table->decimal('latitude', 10, 7)->nullable()->after('address_verified');
            $table->decimal('longitude', 10, 7)->nullable()->after('latitude');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('phone_verifications');
        Schema::dropIfExists('registration_tokens');

        Schema::table('investors', function (Blueprint $table) {
            $table->dropColumn([
                'date_of_birth', 'id_type', 'phone_verified',
                'id_verified', 'address_verified', 'latitude', 'longitude',
            ]);
        });
    }
};
