<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AdminLoginRequest;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AdminAuthController extends Controller
{
    public function login(AdminLoginRequest $r)
    {
        $u = User::where('email', $r->email)->first();
        if (! $u || ! $u->is_active || ! Hash::check($r->password, $u->password)) {
            throw ValidationException::withMessages(['email' => ['The supplied credentials are invalid.']]);
        }

        $token = $u->createToken('admin', ['*'], now()->addHours(8));

        return response()->json(['token' => $token->plainTextToken, 'expires_at' => $token->accessToken->expires_at, 'admin' => ['name' => $u->name, 'email' => $u->email]]);
    }

    public function logout()
    {
        request()->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out.']);
    }

    public function me()
    {
        return response()->json(['data' => request()->user()->only(['name', 'email'])]);
    }
}
