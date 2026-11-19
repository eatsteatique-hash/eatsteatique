<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $name = env('ADMIN_NAME');
        $email = env('ADMIN_EMAIL');
        $password = env('ADMIN_PASSWORD');
        if (! $name && ! $email && ! $password) {
            $this->command?->warn('No admin created. Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD before seeding to create the first admin.');

            return;
        }
        if (! $name || ! $email || ! $password || $password === 'change-this-before-seeding') {
            throw new RuntimeException('Set a real ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in .env before seeding.');
        }
        User::updateOrCreate(['email' => $email], ['name' => $name, 'password' => $password, 'is_active' => true]);
    }
}
