<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Double-submit CSRF check for cookie-authenticated browser sessions.
 *
 * Moving the token into an HttpOnly cookie stops token theft, but a cookie is
 * sent automatically by the browser, so any other site could trigger writes on
 * the visitor's behalf. Every mutating request that carries the session cookie
 * must therefore repeat the readable `XSRF-TOKEN` cookie in the
 * `X-XSRF-TOKEN` header. Requests authenticated by an explicit Bearer header
 * (scripts, mobile clients, tests) have no ambient cookie and are unaffected.
 */
class VerifyApiCsrfToken
{
    /** Endpoints that cannot carry a CSRF header: no session yet, or server-to-server. */
    private const EXEMPT = [
        'api/login',
        'api/midtrans/webhook',
    ];

    private const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

    public function handle(Request $request, Closure $next): Response
    {
        if (in_array(strtoupper($request->method()), self::SAFE_METHODS, true)) {
            return $next($request);
        }

        $sessionCookie = config('dkm.session_cookie', 'dkm_session');
        $hasSession = (string) $request->cookie($sessionCookie) !== '';

        // Only cookie-authenticated requests need CSRF protection.
        if (! $hasSession || $request->is(...self::EXEMPT)) {
            return $next($request);
        }

        $cookie = (string) $request->cookie(config('dkm.csrf_cookie', 'XSRF-TOKEN'));
        $header = (string) $request->header('X-XSRF-TOKEN', '');

        if ($cookie === '' || $header === '' || ! hash_equals($cookie, $header)) {
            return response()->json([
                'success' => false,
                'message' => 'CSRF token tidak valid. Muat ulang halaman lalu coba lagi.',
            ], 419);
        }

        return $next($request);
    }
}
