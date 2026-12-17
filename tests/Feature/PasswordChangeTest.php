<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PasswordChangeTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_password_reset_forces_a_change_on_next_login(): void
    {
        $superuser = User::factory()->superuser()->create();
        $user = User::factory()->create([
            'username' => 'agent.reset',
            'password' => 'Temp-pass1!',
        ]);

        $this->actingAs($superuser)
            ->patch("/user-management/users/{$user->id}/password", [
                'password' => 'Temp-pass1!',
            ])
            ->assertRedirect();

        $this->assertTrue($user->fresh()->must_change_password);

        $this->post('/logout');
        $this->post('/login', [
            'username' => 'agent.reset',
            'password' => 'Temp-pass1!',
        ])->assertRedirect('/');

        $this->assertAuthenticatedAs($user->fresh());

        // Semua halaman dialihkan ke form ganti sandi.
        $this->get('/')->assertRedirect('/password/change');
        $this->get('/tickets')->assertRedirect('/password/change');
        $this->get('/password/change')->assertOk();
    }

    public function test_user_must_replace_the_temporary_password_before_using_the_app(): void
    {
        $user = User::factory()->create([
            'username' => 'agent.change',
            'password' => 'Temp-pass1!',
            'must_change_password' => true,
        ]);

        $this->actingAs($user);
        $this->get('/')->assertRedirect('/password/change');

        // Sandi lama yang salah ditolak.
        $this->patch('/password/change', [
            'current_password' => 'wrong-password',
            'password' => 'New-pass1!',
            'password_confirmation' => 'New-pass1!',
        ])->assertSessionHasErrors('current_password');

        // Sandi baru harus memenuhi policy dan dikonfirmasi.
        $this->patch('/password/change', [
            'current_password' => 'Temp-pass1!',
            'password' => 'lemah',
            'password_confirmation' => 'lemah',
        ])->assertSessionHasErrors('password');

        $this->patch('/password/change', [
            'current_password' => 'Temp-pass1!',
            'password' => 'New-pass1!',
            'password_confirmation' => 'New-pass1!',
        ])->assertRedirect('/');

        $user->refresh();
        $this->assertFalse($user->must_change_password);
        $this->assertTrue(Hash::check('New-pass1!', $user->password));

        // Sesi tetap aktif setelah sandi diganti, halaman utama bisa dibuka.
        $this->assertAuthenticatedAs($user);
        $this->get('/')->assertOk();
    }

    public function test_announcement_kiosk_is_sent_to_the_password_form_before_the_queue(): void
    {
        $kiosk = User::factory()->create([
            'role' => User::ROLE_ANNOUNCEMENT,
            'status' => User::STATUS_ACTIVE,
            'password' => 'Temp-pass1!',
            'must_change_password' => true,
        ]);

        $this->actingAs($kiosk);

        $this->get('/ticket-queue')->assertRedirect('/password/change');
        $this->get('/password/change')->assertOk();
    }
}
