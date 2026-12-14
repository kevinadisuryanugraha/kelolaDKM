<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\SessionCookie;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required|min:8',
        ]);

        $user = User::where('email', $request->email)->first();

        if (! $user || ! Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Kredensial tidak valid.'],
            ]);
        }

        $token = $user->createToken('keloladkm-session')->plainTextToken;

        // The token is delivered as an HttpOnly cookie only. Returning it in the
        // JSON body would put it back in reach of any XSS payload.
        $response = response()->json([
            'success' => true,
            'data' => [
                'user' => $user->load('roles'),
            ],
        ]);

        return SessionCookie::attach($response, $token);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => $request->user()->load('roles', 'permissions'),
        ]);
    }

    /**
     * Re-issues the readable CSRF cookie, e.g. after the browser dropped it
     * while the session cookie survived. Never exposes the session token.
     */
    public function csrf(): JsonResponse
    {
        $response = response()->json(['success' => true]);
        $response->headers->setCookie(SessionCookie::csrf());

        return $response;
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return SessionCookie::forget(response()->json([
            'success' => true,
            'message' => 'Logged out',
        ]));
    }
}
