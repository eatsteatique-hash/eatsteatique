<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('orders', fn ($request) => Limit::perMinute(10)->by($request->ip()));
        RateLimiter::for('order-lookup', fn ($request) => Limit::perMinute(60)->by($request->ip()));
        RateLimiter::for('admin-login', fn ($request) => Limit::perMinute(5)->by($request->ip().'|'.strtolower((string) $request->input('email'))));
        RateLimiter::for('admin-actions', fn ($request) => Limit::perMinute(120)->by($request->user()?->id.'|'.$request->ip()));
    }
}
