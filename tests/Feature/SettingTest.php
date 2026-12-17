<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SettingTest extends TestCase
{
    use RefreshDatabase;

    public function test_superuser_can_view_settings_page(): void
    {
        $this->actingAs(User::factory()->superuser()->create())
            ->get('/settings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Settings/Index')
                ->has('settings', 3)
                ->where('settings.0.title', 'User control')
                ->where('settings.0.href', '/user-management')
                ->where('settings.1.title', 'Announcement text')
                ->where('settings.1.href', '/user-management/announcement')
                ->where('settings.2.title', 'Feature management')
                ->where('settings.2.href', '/settings/features'));
    }

    public function test_non_superuser_cannot_view_settings_page(): void
    {
        foreach ([User::ROLE_MANAGER, User::ROLE_STAFF, User::ROLE_OPERATOR] as $role) {
            $this->actingAs(User::factory()->create(['role' => $role]))
                ->get('/settings')
                ->assertForbidden();
        }
    }

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/settings')->assertRedirect(route('login'));
    }
}
