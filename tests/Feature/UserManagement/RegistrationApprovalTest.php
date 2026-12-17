<?php

namespace Tests\Feature\UserManagement;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegistrationApprovalTest extends TestCase
{
    use RefreshDatabase;

    public function test_non_superusers_cannot_access_registration_requests(): void
    {
        $staff = User::factory()->create();

        $this->actingAs($staff)->get('/registrations')->assertForbidden();
    }

    public function test_superuser_can_view_registration_requests(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)->get('/registrations')->assertOk();
    }

    public function test_superuser_can_approve_a_registration_with_a_role(): void
    {
        $superuser = User::factory()->superuser()->create();
        $pending = User::factory()->pending()->create([
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $response = $this->actingAs($superuser)->patch("/registrations/{$pending->id}/approve", [
            'role' => User::ROLE_STAFF,
        ]);

        $response->assertRedirect();
        $pending->refresh();

        $this->assertSame(User::STATUS_ACTIVE, $pending->status);
        $this->assertSame(User::ROLE_STAFF, $pending->role);
        $this->assertSame($superuser->id, $pending->reviewed_by);
        $this->assertNotNull($pending->reviewed_at);

        $this->post('/logout');
        $this->post('/login', [
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $this->assertAuthenticatedAs($pending);
    }

    public function test_approval_requires_a_valid_role(): void
    {
        $superuser = User::factory()->superuser()->create();
        $pending = User::factory()->pending()->create();

        $response = $this->actingAs($superuser)->patch("/registrations/{$pending->id}/approve", [
            'role' => 'owner',
        ]);

        $response->assertSessionHasErrors('role');
        $this->assertSame(User::STATUS_PENDING, $pending->refresh()->status);
    }

    public function test_superuser_can_reject_a_registration(): void
    {
        $superuser = User::factory()->superuser()->create();
        $pending = User::factory()->pending()->create([
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $response = $this->actingAs($superuser)->patch("/registrations/{$pending->id}/reject");

        $response->assertRedirect();
        $this->assertSame(User::STATUS_REJECTED, $pending->refresh()->status);

        $this->post('/logout');
        $this->post('/login', [
            'username' => 'budi',
            'password' => 'Rahasia123!',
        ]);

        $this->assertGuest();
    }
}
