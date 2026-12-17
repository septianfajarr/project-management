<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\User;
use App\Support\Features;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class FeatureManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_superuser_can_view_the_feature_management_page(): void
    {
        $superuser = User::factory()->superuser()->create();
        $staff = User::factory()->create(['features' => [Features::PROJECTS]]);

        $this->actingAs($superuser)
            ->get('/settings/features')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Settings/Features')
                ->has('features', count(Features::all()))
                ->has('users', 2));
    }

    public function test_non_superuser_cannot_open_feature_management(): void
    {
        $manager = User::factory()->create(['role' => User::ROLE_MANAGER]);

        $this->actingAs($manager)->get('/settings/features')->assertForbidden();
    }

    public function test_superuser_can_set_a_users_features(): void
    {
        $superuser = User::factory()->superuser()->create();
        $staff = User::factory()->create(['features' => []]);

        $this->actingAs($superuser)
            ->patch("/settings/features/{$staff->id}", [
                'features' => [Features::PROJECTS, Features::REPORTS],
            ])
            ->assertRedirect();

        $this->assertSame([Features::PROJECTS, Features::REPORTS], $staff->refresh()->features);
        $this->assertDatabaseHas('activity_logs', ['action' => 'user.features_updated']);
    }

    public function test_superusers_features_cannot_be_changed(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->patch("/settings/features/{$superuser->id}", ['features' => []])
            ->assertStatus(422);
    }

    public function test_a_user_without_a_feature_cannot_open_that_page(): void
    {
        $withFeature = User::factory()->create(['features' => [Features::PROJECTS]]);
        $withoutFeature = User::factory()->create(['features' => []]);

        $this->actingAs($withFeature)->get('/projects')->assertOk();
        $this->actingAs($withoutFeature)->get('/projects')->assertForbidden();
    }

    public function test_empty_features_block_module_pages_but_not_the_dashboard(): void
    {
        $staff = User::factory()->create(['features' => []]);

        $this->actingAs($staff)->get('/')->assertOk();
        $this->actingAs($staff)->get('/projects')->assertForbidden();
    }

    public function test_superuser_always_has_every_feature(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)->get('/projects')->assertOk();
        $this->actingAs($superuser)->get('/reports')->assertOk();
    }
}
