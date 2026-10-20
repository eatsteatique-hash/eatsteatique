<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Console\Scheduling\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('orders:expire', function () {
    $count = DB::table('orders')->where('status', 'pending')->whereNotNull('qr_expires_at')->where('qr_expires_at', '<', now())->update(['status' => 'expired', 'updated_at' => now()]);
    $this->info("Expired {$count} order(s).");
})->purpose('Expire pending orders whose QR codes have timed out');

app(Schedule::class)->command('orders:expire')->everyFiveMinutes();
