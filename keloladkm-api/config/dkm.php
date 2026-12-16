<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Session Cookie Transport
    |--------------------------------------------------------------------------
    |
    | The API authenticates with a Sanctum token that is delivered in an
    | HttpOnly cookie instead of the JSON response, so page scripts (and any
    | XSS payload) cannot read it. Because the public site runs on a different
    | origin than the API, the cookie must be `SameSite=None` and `Secure`.
    |
    */

    'session_cookie' => env('SESSION_COOKIE_NAME', 'dkm_session'),

    'session_cookie_minutes' => (int) env('SESSION_COOKIE_MINUTES', 720),

    'session_cookie_path' => env('SESSION_COOKIE_PATH', '/'),

    'session_cookie_domain' => env('SESSION_COOKIE_DOMAIN'),

    // null = secure only in production, so local http development still works.
    'session_cookie_secure' => env('SESSION_COOKIE_SECURE') === null
        ? null
        : filter_var(env('SESSION_COOKIE_SECURE'), FILTER_VALIDATE_BOOLEAN),

    'session_cookie_samesite' => env('SESSION_COOKIE_SAMESITE', 'none'),

    /*
    |--------------------------------------------------------------------------
    | Default Masjid
    |--------------------------------------------------------------------------
    |
    | Masjid used when no authenticated user carries a masjid_id: public
    | endpoints, artisan commands and the first boot. Set DEFAULT_MASJID_ID in
    | production so a missing value never silently picks the wrong masjid.
    |
    */

    'default_masjid_id' => env('DEFAULT_MASJID_ID'),

    /*
    |--------------------------------------------------------------------------
    | Double-Submit CSRF
    |--------------------------------------------------------------------------
    |
    | Readable cookie echoed back in the `X-XSRF-TOKEN` header by the client.
    |
    */

    'csrf_cookie' => env('CSRF_COOKIE_NAME', 'XSRF-TOKEN'),

    'csrf_header' => env('CSRF_HEADER_NAME', 'X-XSRF-TOKEN'),

];
