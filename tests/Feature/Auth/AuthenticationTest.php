<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered(): void
    {
        $this->get('/login')->assertOk();
    }

    public function test_guests_are_redirected_to_login(): void
    {
        $this->get('/')->assertRedirect(route('login'));
    }

    public function test_users_can_authenticate_with_username_and_password(): void
    {
        $user = User::factory()->create([
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $response = $this->post('/login', [
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $this->assertAuthenticatedAs($user);
        $response->assertRedirect(route('home'));
    }

    public function test_login_is_case_insensitive_for_username(): void
    {
        $user = User::factory()->create([
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $this->post('/login', [
            'username' => 'BUDI',
            'password' => 'Rahasia123!',
        ]);

        $this->assertAuthenticatedAs($user);
    }

    public function test_users_cannot_authenticate_with_invalid_password(): void
    {
        User::factory()->create(['username' => 'budi']);

        $response = $this->from('/login')->post('/login', [
            'username' => 'budi',
            'password' => 'password-salah',
        ]);

        $this->assertGuest();
        $response->assertRedirect('/login');
        $response->assertSessionHasErrors(['username' => 'The username or password is incorrect.']);
    }

    public function test_remember_me_issues_a_recaller_cookie(): void
    {
        User::factory()->create([
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $response = $this->post('/login', [
            'username' => 'budi',
            'password' => 'Rahasia123!',
            'remember' => true,
        ]);

        $this->assertAuthenticated();
        $response->assertCookie(Auth::guard('web')->getRecallerName());
    }

    public function test_users_can_logout(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post('/logout');

        $this->assertGuest();
        $response->assertRedirect(route('login'));
    }

    public function test_authenticated_users_are_redirected_away_from_login(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get('/login')->assertRedirect(route('home'));
    }
}
