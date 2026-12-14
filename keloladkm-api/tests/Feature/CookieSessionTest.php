<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The session token must never be readable by page scripts, and a cookie that
 * the browser sends automatically must not be enough on its own to perform
 * writes.
 */
class CookieSessionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\RoleSeeder::class);
    }

    private function login(User $user): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'password123',
        ]);
    }

    private function sessionToken(\Illuminate\Testing\TestResponse $response): string
    {
        $cookie = $response->getCookie(config('dkm.session_cookie'), false);

        $this->assertNotNull($cookie, 'Session cookie was not set.');

        return $cookie->getValue();
    }

    public function test_login_delivers_token_in_httponly_cookie_not_json(): void
    {
        $user = User::factory()->create(['password' => bcrypt('password123')]);

        $response = $this->login($user);

        $response->assertStatus(200)
            ->assertJsonMissingPath('data.token')
            ->assertJsonPath('data.user.email', $user->email);

        $session = $response->getCookie(config('dkm.session_cookie'), false);
        $this->assertNotNull($session);
        $this->assertTrue($session->isHttpOnly(), 'Session cookie must be HttpOnly.');
        $this->assertNotEmpty($session->getValue());

        // The CSRF cookie is intentionally readable, but must differ from the token.
        $csrf = $response->getCookie(config('dkm.csrf_cookie'), false);
        $this->assertNotNull($csrf);
        $this->assertFalse($csrf->isHttpOnly());
        $this->assertNotSame($session->getValue(), $csrf->getValue());
    }

    public function test_session_cookie_authenticates_requests(): void
    {
        $user = User::factory()->create(['password' => bcrypt('password123')]);
        $token = $this->sessionToken($this->login($user));

        $this->withCredentials()->withUnencryptedCookie(config('dkm.session_cookie'), $token)
            ->getJson('/api/me')
            ->assertStatus(200)
            ->assertJsonPath('data.email', $user->email);
    }

    public function test_cookie_authenticated_write_without_csrf_header_is_rejected(): void
    {
        $user = User::factory()->create(['password' => bcrypt('password123')]);
        $token = $this->sessionToken($this->login($user));

        $this->withCredentials()->withUnencryptedCookie(config('dkm.session_cookie'), $token)
            ->postJson('/api/logout')
            ->assertStatus(419)
            ->assertJsonPath('success', false);

        // Rejected request must not have destroyed the session.
        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_cookie_authenticated_write_with_csrf_header_succeeds(): void
    {
        $user = User::factory()->create(['password' => bcrypt('password123')]);
        $login = $this->login($user);

        $token = $this->sessionToken($login);
        $csrf = $login->getCookie(config('dkm.csrf_cookie'), false)->getValue();

        $this->withCredentials()->withUnencryptedCookie(config('dkm.session_cookie'), $token)
            ->withUnencryptedCookie(config('dkm.csrf_cookie'), $csrf)
            ->withHeader('X-XSRF-TOKEN', $csrf)
            ->postJson('/api/logout')
            ->assertStatus(200);

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_csrf_header_must_match_cookie(): void
    {
        $user = User::factory()->create(['password' => bcrypt('password123')]);
        $login = $this->login($user);

        $token = $this->sessionToken($login);
        $csrf = $login->getCookie(config('dkm.csrf_cookie'), false)->getValue();

        $this->withCredentials()->withUnencryptedCookie(config('dkm.session_cookie'), $token)
            ->withUnencryptedCookie(config('dkm.csrf_cookie'), $csrf)
            ->withHeader('X-XSRF-TOKEN', 'attacker-supplied-value')
            ->postJson('/api/logout')
            ->assertStatus(419);
    }

    public function test_bearer_header_clients_are_not_forced_through_csrf(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('script-client')->plainTextToken;

        $this->withToken($token)->postJson('/api/logout')->assertStatus(200);
    }

    public function test_logout_expires_both_cookies(): void
    {
        $user = User::factory()->create(['password' => bcrypt('password123')]);
        $login = $this->login($user);

        $token = $this->sessionToken($login);
        $csrf = $login->getCookie(config('dkm.csrf_cookie'), false)->getValue();

        $response = $this->withCredentials()->withUnencryptedCookie(config('dkm.session_cookie'), $token)
            ->withUnencryptedCookie(config('dkm.csrf_cookie'), $csrf)
            ->withHeader('X-XSRF-TOKEN', $csrf)
            ->postJson('/api/logout');

        $response->assertStatus(200);

        $forgotten = $response->getCookie(config('dkm.session_cookie'), false);
        $this->assertNotNull($forgotten);
        $this->assertSame('', (string) $forgotten->getValue());
    }

    public function test_csrf_endpoint_issues_readable_cookie_only(): void
    {
        $response = $this->getJson('/api/auth/csrf');

        $response->assertStatus(200)
            ->assertJsonMissingPath('data.token');

        $csrf = $response->getCookie(config('dkm.csrf_cookie'), false);
        $this->assertNotNull($csrf);
        $this->assertFalse($csrf->isHttpOnly());
    }

    public function test_login_is_exempt_from_csrf_even_with_stale_session_cookie(): void
    {
        $user = User::factory()->create(['password' => bcrypt('password123')]);

        $this->withCredentials()->withUnencryptedCookie(config('dkm.session_cookie'), 'stale-token-value')
            ->postJson('/api/login', [
                'email' => $user->email,
                'password' => 'password123',
            ])
            ->assertStatus(200);
    }

    /**
     * `SameSite=None` is only honoured by browsers together with `Secure`.
     * A cross-site cookie without it is silently dropped, which looks like a
     * random 401 storm in the dashboard.
     */
    public function test_session_cookie_is_secure_when_samesite_is_none(): void
    {
        config(['dkm.session_cookie_samesite' => 'none']);
        config(['dkm.session_cookie_secure' => false]);

        $cookie = \App\Support\SessionCookie::session('test-token');

        $this->assertTrue($cookie->isSecure(), 'SameSite=None cookie must also be Secure');
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('none', $cookie->getSameSite());
    }

    public function test_csrf_cookie_is_secure_and_readable_under_same_policy(): void
    {
        config(['dkm.session_cookie_samesite' => 'none']);
        config(['dkm.session_cookie_secure' => false]);

        $cookie = \App\Support\SessionCookie::csrf();

        $this->assertTrue($cookie->isSecure());
        $this->assertFalse($cookie->isHttpOnly(), 'the client must read this one');
    }

    /**
     * Browsers send the cookie exactly as issued: the `|` in a Sanctum token
     * arrives percent-encoded. Reading the raw cookie bag must still resolve
     * the token, otherwise a real reload answers 401 while every test using a
     * hand-built token passes.
     */
    public function test_url_encoded_cookie_value_authenticates(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('web')->plainTextToken;
        $this->assertStringContainsString('|', $token);

        $this->withCredentials()
            ->withUnencryptedCookie(config('dkm.session_cookie'), rawurlencode($token))
            ->getJson('/api/me')
            ->assertStatus(200)
            ->assertJsonPath('data.id', $user->id);
    }
}
