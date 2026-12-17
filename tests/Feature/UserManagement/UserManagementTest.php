<?php

namespace Tests\Feature\UserManagement;

use App\Models\ActivityLog;
use App\Models\Department;
use App\Models\Division;
use App\Models\User;
use App\Support\Features;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_non_superusers_cannot_access_user_management(): void
    {
        foreach ([User::ROLE_STAFF, User::ROLE_OPERATOR] as $role) {
            $user = User::factory()->create(['role' => $role]);

            $this->actingAs($user)->get('/user-management')->assertForbidden();
        }
    }

    public function test_manager_sees_only_users_in_their_department(): void
    {
        $it = Department::create(['name' => 'IT']);
        $other = Department::create(['name' => 'Quality Assurance']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $it->id]);
        User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $it->id]);
        User::factory()->create(['role' => User::ROLE_STAFF, 'department_id' => $other->id]);

        $this->actingAs($manager)
            ->get('/user-management')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('UserManagement/Index')
                ->where('pageTitle', 'Department')
                ->where('backHref', null)
                ->has('users', 2)
                ->has('departments', 1)
                ->where('departments.0.name', 'IT')
                ->where('can.manageUsers', false)
                ->where('can.manageDepartments', false)
                ->where('can.manageDivisions', true)
                ->where('can.viewActivity', false)
                ->where('can.approveRegistrations', false));
    }

    public function test_manager_can_create_division_in_own_department(): void
    {
        $it = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $it->id]);

        $this->actingAs($manager)
            ->post('/user-management/divisions', ['department_id' => $it->id, 'name' => 'Network Ops'])
            ->assertRedirect();

        $this->assertDatabaseHas('divisions', ['name' => 'Network Ops', 'department_id' => $it->id]);
    }

    public function test_manager_division_is_forced_to_own_department(): void
    {
        $it = Department::create(['name' => 'IT']);
        $other = Department::create(['name' => 'Quality Assurance']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $it->id]);

        $this->actingAs($manager)
            ->post('/user-management/divisions', ['department_id' => $other->id, 'name' => 'QA Sub'])
            ->assertRedirect();

        $this->assertDatabaseHas('divisions', ['name' => 'QA Sub', 'department_id' => $it->id]);
        $this->assertDatabaseMissing('divisions', ['name' => 'QA Sub', 'department_id' => $other->id]);
    }

    public function test_manager_cannot_change_another_departments_division(): void
    {
        $it = Department::create(['name' => 'IT']);
        $other = Department::create(['name' => 'Quality Assurance']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $it->id]);
        $division = Division::create(['department_id' => $other->id, 'name' => 'QA Sub']);

        $this->actingAs($manager)
            ->patch("/user-management/divisions/{$division->id}", [
                'department_id' => $other->id,
                'name' => 'Diubah',
            ])
            ->assertForbidden();

        $this->actingAs($manager)
            ->delete("/user-management/divisions/{$division->id}")
            ->assertForbidden();

        $this->assertDatabaseHas('divisions', ['id' => $division->id, 'name' => 'QA Sub']);
    }

    public function test_manager_cannot_manage_departments_or_announcement(): void
    {
        $it = Department::create(['name' => 'IT']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $it->id]);

        $this->actingAs($manager)->post('/user-management/departments', ['name' => 'Baru'])->assertForbidden();
        $this->actingAs($manager)->get('/user-management/announcement')->assertForbidden();
        $this->actingAs($manager)->get('/registrations')->assertForbidden();
    }

    public function test_manager_can_create_user_in_own_department(): void
    {
        $it = Department::create(['name' => 'IT']);
        $division = Division::create(['department_id' => $it->id, 'name' => 'Support']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $it->id]);

        $this->actingAs($manager)
            ->post('/user-management/users', [
                'name' => 'User Baru',
                'username' => 'user.baru',
                'email' => 'baru@example.com',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'department_id' => $it->id,
                'division_id' => $division->id,
                'password' => 'Rahasia123!',
                'password_confirmation' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', [
            'username' => 'user.baru',
            'department_id' => $it->id,
            'division_id' => $division->id,
        ]);
    }

    public function test_manager_cannot_create_superuser_or_user_outside_department(): void
    {
        $it = Department::create(['name' => 'IT']);
        $qa = Department::create(['name' => 'Quality Assurance']);
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER, 'department_id' => $it->id]);

        $this->actingAs($manager)
            ->post('/user-management/users', [
                'name' => 'Nakal',
                'username' => 'nakal',
                'email' => null,
                'role' => User::ROLE_SUPERUSER,
                'status' => User::STATUS_ACTIVE,
                'department_id' => $qa->id,
                'password' => 'Rahasia123!',
                'password_confirmation' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', [
            'username' => 'nakal',
            'role' => User::ROLE_STAFF,
            'department_id' => $it->id,
        ]);
    }

    public function test_staff_cannot_create_user(): void
    {
        $staff = User::factory()->create();

        $this->actingAs($staff)->post('/user-management/users', [])->assertForbidden();
    }

    public function test_superuser_can_view_user_management(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->get('/user-management')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('UserManagement/Index')
                ->where('pageTitle', 'User control')
                ->where('backHref', '/settings'));
    }

    public function test_superuser_can_create_a_department(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/departments', ['name' => 'Quality Assurance'])
            ->assertRedirect();

        $this->assertDatabaseHas('departments', ['name' => 'Quality Assurance']);
    }

    public function test_superuser_can_create_a_division_inside_a_department(): void
    {
        $superuser = User::factory()->superuser()->create();
        $department = Department::create(['name' => 'Quality Assurance']);

        $this->actingAs($superuser)
            ->post('/user-management/divisions', [
                'department_id' => $department->id,
                'name' => 'Inspection',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('divisions', [
            'department_id' => $department->id,
            'name' => 'Inspection',
        ]);
    }

    public function test_superuser_can_create_a_user_with_department_and_division(): void
    {
        $superuser = User::factory()->superuser()->create();
        $department = Department::create(['name' => 'Quality Assurance']);
        $division = Division::create(['department_id' => $department->id, 'name' => 'Inspection']);

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Budi Santoso',
                'username' => 'budi',
                'email' => 'budi@example.com',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'department_id' => $department->id,
                'division_id' => $division->id,
                'password' => 'Rahasia123!',
                'password_confirmation' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', [
            'username' => 'budi',
            'department_id' => $department->id,
            'division_id' => $division->id,
        ]);
    }

    public function test_division_must_belong_to_the_selected_department(): void
    {
        $superuser = User::factory()->superuser()->create();
        $department = Department::create(['name' => 'Quality Assurance']);
        $otherDepartment = Department::create(['name' => 'Production']);
        $division = Division::create(['department_id' => $department->id, 'name' => 'Inspection']);

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Budi Santoso',
                'username' => 'budi',
                'email' => 'budi@example.com',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'department_id' => $otherDepartment->id,
                'division_id' => $division->id,
                'password' => 'Rahasia123!',
                'password_confirmation' => 'Rahasia123!',
            ])
            ->assertSessionHasErrors('division_id');

        $this->assertDatabaseMissing('users', ['username' => 'budi']);
    }

    public function test_superuser_can_create_a_user_without_email(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'No Email User',
                'username' => 'noemail',
                'email' => '',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'password' => 'Rahasia123!',
                'password_confirmation' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', [
            'username' => 'noemail',
            'email' => null,
        ]);
    }

    public function test_superuser_can_create_an_operator_with_a_grade(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Operator One',
                'username' => 'operator1',
                'email' => '',
                'role' => User::ROLE_OPERATOR,
                'status' => User::STATUS_ACTIVE,
                'grade' => '1A',
                'password' => 'Rahasia123!',
                'password_confirmation' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', ['username' => 'operator1', 'grade' => '1A']);
    }

    public function test_grade_is_cleared_for_non_operator_roles(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Staff One',
                'username' => 'staff1',
                'email' => '',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'grade' => '1A',
                'password' => 'Rahasia123!',
                'password_confirmation' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', ['username' => 'staff1', 'grade' => null]);
    }

    public function test_superuser_can_create_an_announcement_kiosk_user(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Kiosk Antrian',
                'username' => 'kiosk.antrian',
                'email' => '',
                'role' => User::ROLE_ANNOUNCEMENT,
                'status' => User::STATUS_ACTIVE,
                'password' => 'Rahasia123!',
                'password_confirmation' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $kiosk = User::query()->where('username', 'kiosk.antrian')->firstOrFail();

        $this->assertSame(User::ROLE_ANNOUNCEMENT, $kiosk->role);
        // Kiosk otomatis mendapat akses layar antrian tanpa centang manual.
        $this->assertContains(Features::QUEUE, $kiosk->featureKeys());

        $this->post('/logout');
        $this->actingAs($kiosk)->get('/ticket-queue')->assertOk();
    }

    public function test_manager_cannot_create_announcement_users(): void
    {
        $department = Department::create(['name' => 'IT']);
        $manager = User::factory()->create([
            'role' => User::ROLE_MANAGER,
            'department_id' => $department->id,
        ]);

        $this->actingAs($manager)
            ->post('/user-management/users', [
                'name' => 'Kiosk Dari Manager',
                'username' => 'kiosk.manager',
                'email' => '',
                'role' => User::ROLE_ANNOUNCEMENT,
                'status' => User::STATUS_ACTIVE,
                'password' => 'Rahasia123!',
                'password_confirmation' => 'Rahasia123!',
            ])
            ->assertRedirect();

        // Manager hanya boleh membuat staff/operator; role lain dipaksa staff.
        $this->assertDatabaseHas('users', [
            'username' => 'kiosk.manager',
            'role' => User::ROLE_STAFF,
            'department_id' => $department->id,
        ]);
    }

    public function test_invalid_grade_is_rejected(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Operator Two',
                'username' => 'operator2',
                'email' => '',
                'role' => User::ROLE_OPERATOR,
                'status' => User::STATUS_ACTIVE,
                'grade' => '2A',
                'password' => 'Rahasia123!',
                'password_confirmation' => 'Rahasia123!',
            ])
            ->assertSessionHasErrors('grade');

        $this->assertDatabaseMissing('users', ['username' => 'operator2']);
    }

    public function test_superuser_can_reset_another_users_password(): void
    {
        $superuser = User::factory()->superuser()->create();
        $target = User::factory()->create([
            'username' => 'budi',
            'password' => 'old-password',
        ]);

        $this->actingAs($superuser)
            ->patch("/user-management/users/{$target->id}/password", [
                'password' => 'New-password1!',
            ])
            ->assertRedirect();

        $this->post('/logout');
        $this->post('/login', [
            'username' => 'budi',
            'password' => 'New-password1!',
        ]);

        $this->assertAuthenticatedAs($target->refresh());
    }

    public function test_reset_password_requires_a_minimum_length_password(): void
    {
        $superuser = User::factory()->superuser()->create();
        $target = User::factory()->create();

        $this->actingAs($superuser)
            ->patch("/user-management/users/{$target->id}/password", [
                'password' => 'short',
            ])
            ->assertSessionHasErrors('password');
    }

    public function test_superuser_can_create_a_user_with_a_single_password_field(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Single Password',
                'username' => 'singlepass',
                'email' => '',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'password' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', ['username' => 'singlepass']);
    }

    public function test_user_management_exposes_pending_registration_count(): void
    {
        $superuser = User::factory()->superuser()->create();
        User::factory()->pending()->create();

        $this->actingAs($superuser)
            ->get('/user-management')
            ->assertInertia(fn (Assert $page) => $page
                ->where('notifications.0.id', 'registration-requests')
                ->where('notifications.0.count', 1));
    }

    public function test_superuser_can_create_a_user_with_a_nik(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Nik User',
                'username' => 'nikuser',
                'email' => '',
                'nik' => '3171234567890001',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'password' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', ['username' => 'nikuser', 'nik' => '3171234567890001']);
    }

    public function test_nik_must_be_unique(): void
    {
        $superuser = User::factory()->superuser()->create();
        User::factory()->create(['nik' => '3171234567890001']);

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Nik User',
                'username' => 'nikuser',
                'email' => '',
                'nik' => '3171234567890001',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'password' => 'Rahasia123!',
            ])
            ->assertSessionHasErrors('nik');
    }

    public function test_user_password_must_meet_the_policy(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Weak User',
                'username' => 'weakuser',
                'email' => '',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'password' => 'Weakpass1',
            ])
            ->assertSessionHasErrors('password');

        $this->assertDatabaseMissing('users', ['username' => 'weakuser']);
    }

    public function test_password_change_invalidates_existing_sessions(): void
    {
        $user = User::factory()->create(['password' => 'Old-password1!']);

        $this->actingAs($user)->get('/');
        $this->assertAuthenticatedAs($user);

        $user->forceFill(['password' => 'New-password1!'])->save();

        $this->get('/');
        $this->assertGuest();
    }

    public function test_reset_password_clears_remember_token(): void
    {
        $superuser = User::factory()->superuser()->create();
        $target = User::factory()->create(['remember_token' => 'remember-token']);

        $this->actingAs($superuser)
            ->patch("/user-management/users/{$target->id}/password", [
                'password' => 'New-password1!',
            ])
            ->assertRedirect();

        $this->assertNull($target->refresh()->remember_token);
    }

    public function test_username_is_normalized_and_case_variants_are_rejected(): void
    {
        $superuser = User::factory()->superuser()->create();
        User::factory()->create(['username' => 'budi']);

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Budi Duplicate',
                'username' => 'BUDI',
                'email' => '',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'password' => 'Rahasia123!',
            ])
            ->assertSessionHasErrors('username');

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Budi New',
                'username' => 'Budi.Baru',
                'email' => '',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'password' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', ['username' => 'budi.baru']);
    }

    public function test_administrator_actions_are_audited(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/departments', ['name' => 'Audit Department'])
            ->assertRedirect();

        $this->assertDatabaseHas('activity_logs', [
            'actor_id' => $superuser->id,
            'action' => 'department.created',
            'description' => 'Created department Audit Department.',
        ]);

        $this->actingAs($superuser)
            ->get('/user-management')
            ->assertInertia(fn (Assert $page) => $page->has('activityLogs', 1));
    }

    public function test_password_reset_audit_does_not_store_the_password(): void
    {
        $superuser = User::factory()->superuser()->create();
        $target = User::factory()->create();

        $this->actingAs($superuser)
            ->patch("/user-management/users/{$target->id}/password", ['password' => 'New-password1!'])
            ->assertRedirect();

        $log = ActivityLog::where('action', 'user.password_reset')->firstOrFail();

        $this->assertSame($superuser->id, $log->actor_id);
        $this->assertNull($log->metadata);
        $this->assertStringNotContainsString('New-password1!', $log->description);
    }

    public function test_activity_logs_are_archived_monthly_and_never_deleted(): void
    {
        $superuser = User::factory()->superuser()->create();

        $old = ActivityLog::create([
            'actor_id' => $superuser->id,
            'action' => 'test.old',
            'description' => 'Old event.',
            'ip_address' => '127.0.0.1',
        ]);
        $old->forceFill(['created_at' => now()->subMonth()])->save();

        ActivityLog::create([
            'actor_id' => $superuser->id,
            'action' => 'test.recent',
            'description' => 'Recent event.',
            'ip_address' => '127.0.0.1',
        ]);

        $this->artisan('activity:archive')->assertSuccessful();

        $this->assertNotNull($old->refresh()->archived_at);
        $this->assertSame(2, ActivityLog::count());

        $this->actingAs($superuser)
            ->get('/user-management')
            ->assertInertia(fn (Assert $page) => $page
                ->has('activityLogs', 1)
                ->where('activityLogs.0.description', 'Recent event.'));
    }

    public function test_superuser_can_grant_ticket_management(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/user-management/users', [
                'name' => 'Ticket Admin',
                'username' => 'ticketadmin',
                'email' => '',
                'role' => User::ROLE_STAFF,
                'status' => User::STATUS_ACTIVE,
                'manage_ticket' => true,
                'password' => 'Rahasia123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', ['username' => 'ticketadmin', 'manage_ticket' => true]);
    }

    public function test_superuser_cannot_delete_their_own_account(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->delete("/user-management/users/{$superuser->id}")
            ->assertStatus(422);

        $this->assertDatabaseHas('users', ['id' => $superuser->id]);
    }

    public function test_superuser_can_bulk_delete_users_except_themselves(): void
    {
        $superuser = User::factory()->superuser()->create();
        $first = User::factory()->create();
        $second = User::factory()->create();

        $this->actingAs($superuser)
            ->delete('/user-management/users', [
                'ids' => [$first->id, $second->id, $superuser->id],
            ])
            ->assertRedirect();

        $this->assertDatabaseMissing('users', ['id' => $first->id]);
        $this->assertDatabaseMissing('users', ['id' => $second->id]);
        $this->assertDatabaseHas('users', ['id' => $superuser->id]);
    }
}
