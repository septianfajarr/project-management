<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_screen_can_be_rendered(): void
    {
        $this->get('/register')->assertOk();
    }

    public function test_registration_creates_a_pending_user(): void
    {
        $response = $this->post('/register', [
            'name' => 'Budi Santoso',
            'username' => 'budi',
            'email' => 'BUDI@example.com',
            'password' => 'Rahasia123!',
            'password_confirmation' => 'Rahasia123!',
        ]);

        $response->assertRedirect(route('login'));
        $response->assertSessionHas('status');

        $user = User::where('username', 'budi')->firstOrFail();

        $this->assertSame('budi@example.com', $user->email);
        $this->assertSame(User::STATUS_PENDING, $user->status);
        $this->assertNull($user->role);
    }

    public function test_registration_hashes_the_password_in_the_database(): void
    {
        $this->post('/register', [
            'name' => 'Budi Santoso',
            'username' => 'budi',
            'email' => 'budi@example.com',
            'password' => 'Rahasia123!',
            'password_confirmation' => 'Rahasia123!',
        ])->assertRedirect();

        $stored = User::where('username', 'budi')->firstOrFail()->getRawOriginal('password');

        $this->assertNotSame('Rahasia123!', $stored);
        $this->assertTrue(Hash::check('Rahasia123!', $stored));
    }

    public function test_email_is_required_for_registration(): void
    {
        $response = $this->post('/register', [
            'name' => 'Budi Santoso',
            'username' => 'budi',
            'password' => 'Rahasia123!',
            'password_confirmation' => 'Rahasia123!',
        ]);

        $response->assertSessionHasErrors('email');
        $this->assertDatabaseMissing('users', ['username' => 'budi']);
    }

    public function test_registration_stores_username_in_lowercase(): void
    {
        $this->post('/register', [
            'name' => 'Budi Santoso',
            'username' => 'Budi',
            'email' => 'budi@example.com',
            'password' => 'Rahasia123!',
            'password_confirmation' => 'Rahasia123!',
        ])->assertRedirect();

        $this->assertDatabaseHas('users', ['username' => 'budi']);
    }

    public function test_username_uniqueness_is_case_insensitive(): void
    {
        User::factory()->create(['username' => 'budi']);

        $response = $this->post('/register', [
            'name' => 'Budi Santoso',
            'username' => 'BUDI',
            'email' => 'budi@example.com',
            'password' => 'Rahasia123!',
            'password_confirmation' => 'Rahasia123!',
        ]);

        $response->assertSessionHasErrors('username');
    }

    public function test_registration_allows_dots_in_username(): void
    {
        $this->post('/register', [
            'name' => 'Budi Santoso',
            'username' => 'budi.santoso',
            'email' => 'budi.santoso@example.com',
            'password' => 'Rahasia123!',
            'password_confirmation' => 'Rahasia123!',
        ])->assertRedirect();

        $this->assertDatabaseHas('users', ['username' => 'budi.santoso']);
    }

    public function test_registration_rejects_a_weak_password(): void
    {
        $response = $this->post('/register', [
            'name' => 'Budi Santoso',
            'username' => 'budi',
            'email' => 'budi@example.com',
            'password' => 'weakpass',
            'password_confirmation' => 'weakpass',
        ]);

        $response->assertSessionHasErrors('password');
        $this->assertDatabaseMissing('users', ['username' => 'budi']);
    }

    public function test_registration_is_rate_limited(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->post('/register', []);
        }

        $this->post('/register', [])->assertStatus(429);
    }

    public function test_pending_user_cannot_sign_in(): void
    {
        User::factory()->pending()->create([
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $response = $this->post('/login', [
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $this->assertGuest();
        $response->assertSessionHasErrors(['username' => 'Your account is awaiting Administrator approval.']);
    }

    public function test_rejected_user_cannot_sign_in(): void
    {
        User::factory()->create([
            'username' => 'budi',
            'password' => 'Rahasia123!',
            'role' => null,
            'status' => User::STATUS_REJECTED,
        ]);

        $response = $this->post('/login', [
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $this->assertGuest();
        $response->assertSessionHasErrors(['username' => 'Your registration request was rejected. Contact an Administrator.']);
    }
}
