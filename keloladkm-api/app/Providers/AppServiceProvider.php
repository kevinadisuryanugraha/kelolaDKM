<?php

namespace App\Providers;

use App\Services\CurrentMasjid;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // One instance per request: every tenant global scope and every insert
        // resolves the current masjid from here, so all writes in one request
        // agree on the same masjid.
        $this->app->scoped(CurrentMasjid::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
