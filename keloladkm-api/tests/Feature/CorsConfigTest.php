<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * The public site is served from Cloudflare Pages, so its origin must be
 * allow-listed explicitly: with supports_credentials=true a `*` wildcard is
 * rejected by browsers, meaning a missing origin silently breaks every
 * dashboard request while the API itself looks healthy.
 */
class CorsConfigTest extends TestCase
{
    public function test_public_pages_origin_is_allowed(): void
    {
        $origins = config('cors.allowed_origins');

        $this->assertIsArray($origins);
        $this->assertContains('https://keloladkm.pages.dev', $origins);
        $this->assertNotContains('*', $origins, 'Wildcard origin is incompatible with credentialed requests.');
    }

    public function test_local_development_origins_are_allowed(): void
    {
        $origins = config('cors.allowed_origins');

        $this->assertContains('http://localhost:5173', $origins);
        $this->assertContains('http://127.0.0.1:5173', $origins);
    }
}
