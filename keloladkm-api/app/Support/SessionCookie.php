<?php

namespace App\Support;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Cookie;

/**
 * Builds the HttpOnly session cookie and the readable double-submit CSRF cookie.
 *
 * The API and the public site live on different origins
 * (keloladkm.pages.dev vs the API host), so the session cookie must be
 * `SameSite=None; Secure` — the browser otherwise drops it on cross-site
 * requests and every dashboard call degrades to 401.
 */
class SessionCookie
{
    public static function name(): string
    {
        return config('dkm.session_cookie', 'dkm_session');
    }

    public static function csrfName(): string
    {
        return config('dkm.csrf_cookie', 'XSRF-TOKEN');
    }

    /** Session cookie: never readable from JavaScript. */
    public static function session(string $token): Cookie
    {
        return cookie(
            self::name(),
            $token,
            self::minutes(),
            self::path(),
            self::domain(),
            self::secure(),
            true,          // httpOnly
            false,         // raw
            self::sameSite(),
        );
    }

    /** CSRF cookie: readable on purpose, the client echoes it in a header. */
    public static function csrf(): Cookie
    {
        return cookie(
            self::csrfName(),
            Str::random(40),
            self::minutes(),
            self::path(),
            self::domain(),
            self::secure(),
            false,         // httpOnly = false
            false,
            self::sameSite(),
        );
    }

    public static function attach(JsonResponse $response, string $token): JsonResponse
    {
        $response->headers->setCookie(self::session($token));
        $response->headers->setCookie(self::csrf());

        return $response;
    }

    public static function forget(JsonResponse $response): JsonResponse
    {
        $response->headers->setCookie(cookie()->forget(self::name(), self::path(), self::domain()));
        $response->headers->setCookie(cookie()->forget(self::csrfName(), self::path(), self::domain()));

        return $response;
    }

    private static function minutes(): int
    {
        return (int) config('dkm.session_cookie_minutes', 60 * 12);
    }

    private static function path(): string
    {
        return (string) config('dkm.session_cookie_path', '/');
    }

    private static function domain(): ?string
    {
        $domain = config('dkm.session_cookie_domain');

        return $domain ? (string) $domain : null;
    }

    /**
     * `SameSite=None` without `Secure` is dropped by every modern browser, so
     * the flag is forced on whenever the policy requires cross-site cookies
     * instead of trusting APP_ENV to be set correctly in production.
     */
    private static function secure(): bool
    {
        if (self::sameSite() === 'none') {
            return true;
        }

        $value = config('dkm.session_cookie_secure');

        return $value === null ? app()->environment('production') : (bool) $value;
    }

    private static function sameSite(): string
    {
        return (string) config('dkm.session_cookie_samesite', 'none');
    }
}
