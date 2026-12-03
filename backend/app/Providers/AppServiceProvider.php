<?php

namespace App\Providers;

use App\Contracts\WhatsAppGateway;
use App\Services\Payments\MidtransGateway;
use App\Services\WhatsApp\LogWhatsAppGateway;
use App\Services\Payments\PaymentGateway;
use App\Services\Payments\SimulatedGateway;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(WhatsAppGateway::class, LogWhatsAppGateway::class);

        $this->app->singleton(PaymentGateway::class, function () {
            $midtrans = new MidtransGateway(
                (string) config('payment.midtrans.server_key'),
                (string) config('payment.midtrans.client_key'),
                (bool) config('payment.midtrans.is_production'),
                [(string) config('payment.midtrans.signature_key'), (string) config('payment.midtrans.signature_key_previous')],
            );
            if ($midtrans->available()) {
                return $midtrans;
            }

            // Simulation is on by default in local/testing without keys, and never in production.
            $flag = config('payment.simulation');
            $simulate = ($flag === null || $flag === '') ? true : filter_var($flag, FILTER_VALIDATE_BOOL);

            return ($simulate && ! $this->app->isProduction()) ? new SimulatedGateway : $midtrans;
        });
    }

    public function boot(): void
    {
        Password::defaults(fn () => Password::min(8)->letters()->numbers());

        // Per-IP ceiling on the login endpoint. LoginRequest adds a stricter per-account limit.
        RateLimiter::for('login', fn (Request $request) => Limit::perMinute(20)->by($request->ip()));
        RateLimiter::for('password-reset', fn (Request $request) => [
            Limit::perMinute(3)->by(strtolower((string) $request->input('email')).'|'.$request->ip()),
            Limit::perHour(20)->by($request->ip()),
        ]);
        RateLimiter::for('register', fn (Request $request) => Limit::perHour(10)->by($request->ip()));
    }
}
