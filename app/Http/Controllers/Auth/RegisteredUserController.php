<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\StoreRegistrationRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class RegisteredUserController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('Auth/Index', ['mode' => 'register']);
    }

    public function store(StoreRegistrationRequest $request): RedirectResponse
    {
        User::create([
            ...$request->safe()->only(['name', 'username', 'email', 'password']),
            'status' => User::STATUS_PENDING,
        ]);

        return redirect()
            ->route('login')
            ->with('status', 'Your account request has been received.');
    }
}
