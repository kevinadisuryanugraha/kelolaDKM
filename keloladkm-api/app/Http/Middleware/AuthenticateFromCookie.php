<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Accepts the Sanctum personal access token from the HttpOnly session cookie.
 *
 * The token used to live in `localStorage`, which meant any XSS on the public
 * site could read it and replay the session from an attacker's machine. The
 * cookie is HttpOnly now, so page scripts cannot read it; the token is copied
 * into the Authorization header internally so Sanctum's guard stays untouched.
 */
class AuthenticateFromCookie
{
    public function handle(Request $request, Closure $next): Response
    {
        $name = config('dkm.session_cookie', 'dkm_session');
        $token = $request->cookie($name);

        if (! is_string($token) || $token === '') {
            // Defensive: if the cookie bag is empty but the header still carries
            // the value (some proxies rewrite cookies), read it raw. Laravel
            // already URL-decodes `{id}|{plaintext}` tokens for us.
            $header = $request->headers->get('cookie', '');
            if (preg_match('/(?:^|;\s*)'.preg_quote($name, '/').'=([^;]*)/', $header, $m)) {
                $token = urldecode($m[1]);
            }
        } elseif (str_contains($token, '%7C') || str_contains($token, '%7c')) {
            $token = urldecode($token);
        }

        if (is_string($token) && $token !== '' && ! $request->bearerToken()) {
            $request->headers->set('Authorization', 'Bearer '.$token);
        }

        return $next($request);
    }
}
