<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'info@firmly.co.ke'],
            [
                'name' => 'Admin',
                'password' => '@Kenya254Ken',
                'role' => 'admin',
            ]
        );
    }
}
