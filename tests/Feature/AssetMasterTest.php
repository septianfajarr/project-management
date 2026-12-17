<?php

namespace Tests\Feature;

use App\Models\AssetCategory;
use App\Models\AssetSubCategory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AssetMasterTest extends TestCase
{
    use RefreshDatabase;

    public function test_superuser_can_view_master_asset_page(): void
    {
        $category = AssetCategory::create(['name' => 'Computer']);
        AssetSubCategory::create([
            'asset_category_id' => $category->id,
            'code' => 'LAP',
            'name' => 'Laptop',
        ]);

        $this->actingAs(User::factory()->superuser()->create())
            ->get('/settings/master-assets')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Assets/Master')
                ->has('categories', 1)
                ->where('categories.0.name', 'Computer')
                ->where('categories.0.subCategoriesCount', 1)
                ->has('subCategories', 1)
                ->where('subCategories.0.code', 'LAP')
                ->where('subCategories.0.category', 'Computer'));
    }

    public function test_non_superusers_cannot_access_master_asset(): void
    {
        foreach ([User::ROLE_MANAGER, User::ROLE_STAFF, User::ROLE_OPERATOR] as $role) {
            $user = User::factory()->create(['role' => $role]);

            $this->actingAs($user)->get('/settings/master-assets')->assertForbidden();
        }
    }

    public function test_superuser_can_create_update_and_delete_a_category(): void
    {
        $superuser = User::factory()->superuser()->create();

        $this->actingAs($superuser)
            ->post('/settings/master-assets/categories', ['name' => 'Printer'])
            ->assertRedirect();

        $category = AssetCategory::query()->where('name', 'Printer')->firstOrFail();

        $this->actingAs($superuser)
            ->patch("/settings/master-assets/categories/{$category->id}", ['name' => 'Printer Inkjet'])
            ->assertRedirect();

        $this->assertDatabaseHas('asset_categories', ['id' => $category->id, 'name' => 'Printer Inkjet']);

        $this->actingAs($superuser)
            ->delete("/settings/master-assets/categories/{$category->id}")
            ->assertRedirect();

        $this->assertDatabaseMissing('asset_categories', ['id' => $category->id]);
    }

    public function test_category_with_sub_categories_cannot_be_deleted(): void
    {
        $superuser = User::factory()->superuser()->create();
        $category = AssetCategory::create(['name' => 'Computer']);
        AssetSubCategory::create([
            'asset_category_id' => $category->id,
            'code' => 'LAP',
            'name' => 'Laptop',
        ]);

        $this->actingAs($superuser)
            ->delete("/settings/master-assets/categories/{$category->id}")
            ->assertRedirect()
            ->assertSessionHasErrors('category');

        $this->assertDatabaseHas('asset_categories', ['id' => $category->id]);
    }

    public function test_superuser_can_create_update_and_delete_a_sub_category(): void
    {
        $superuser = User::factory()->superuser()->create();
        $category = AssetCategory::create(['name' => 'Computer']);

        $this->actingAs($superuser)
            ->post('/settings/master-assets/sub-categories', [
                'asset_category_id' => $category->id,
                'code' => 'LAP',
                'name' => 'Laptop',
            ])
            ->assertRedirect();

        $subCategory = AssetSubCategory::query()->where('code', 'LAP')->firstOrFail();

        $this->actingAs($superuser)
            ->patch("/settings/master-assets/sub-categories/{$subCategory->id}", [
                'asset_category_id' => $category->id,
                'code' => 'LAP2',
                'name' => 'Laptop Pro',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('asset_sub_categories', [
            'id' => $subCategory->id,
            'code' => 'LAP2',
            'name' => 'Laptop Pro',
        ]);

        $this->actingAs($superuser)
            ->delete("/settings/master-assets/sub-categories/{$subCategory->id}")
            ->assertRedirect();

        $this->assertDatabaseMissing('asset_sub_categories', ['id' => $subCategory->id]);
    }

    public function test_sub_category_code_must_be_unique(): void
    {
        $superuser = User::factory()->superuser()->create();
        $category = AssetCategory::create(['name' => 'Computer']);
        AssetSubCategory::create([
            'asset_category_id' => $category->id,
            'code' => 'LAP',
            'name' => 'Laptop',
        ]);

        $this->actingAs($superuser)
            ->post('/settings/master-assets/sub-categories', [
                'asset_category_id' => $category->id,
                'code' => 'LAP',
                'name' => 'Laptop lain',
            ])
            ->assertSessionHasErrors('code');
    }
}
