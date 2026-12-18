<?php

namespace Tests\Feature;

use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\AssetSubCategory;
use App\Models\Department;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Tests\TestCase;

class AssetManagementTest extends TestCase
{
    use RefreshDatabase;

    private function superuser(): User
    {
        return User::factory()->superuser()->create();
    }

    private function masterData(): void
    {
        $computer = AssetCategory::create(['name' => 'Computer']);
        AssetSubCategory::create([
            'asset_category_id' => $computer->id,
            'code' => 'LAP',
            'name' => 'Laptop',
        ]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function payload(array $overrides = []): array
    {
        return [
            'department_id' => null,
            'category' => 'Computer',
            'sub_category' => 'Laptop',
            'plant' => 'TRSC1',
            'asset_id' => 'EDP-AST-COM-029',
            'asset_no' => '1901100',
            'rev_date' => '2026-12-01',
            'location' => 'T1 - Area Office Lt.2',
            'pic' => 'lina.yuliani',
            'pic_name' => 'Lina Yuliani',
            'mac_address' => '04:7D:7B:AB:02:67',
            'ip_address' => '192.168.5.175',
            'status' => Asset::STATUS_ACTIVE,
            'printed_at' => '2026-12-10T09:30',
            'notes' => 'Catatan',
            ...$overrides,
        ];
    }

    public function test_superuser_can_view_the_asset_panel(): void
    {
        Department::create(['name' => 'IT']);
        Asset::create($this->payload());

        $this->actingAs($this->superuser())
            ->get('/settings/assets')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Assets/Index')
                ->has('assets', 1)
                ->where('assets.0.assetId', 'EDP-AST-COM-029')
                ->where('filters.search_by', 'all')
                ->has('searchFields', 7));
    }

    public function test_asset_access_follows_the_feature_and_role(): void
    {
        $department = Department::create(['name' => 'IT']);
        $asset = Asset::create($this->payload());

        // Tanpa fitur Assets tidak boleh masuk.
        $withoutFeature = User::factory()->create(['role' => User::ROLE_STAFF, 'features' => []]);
        $this->actingAs($withoutFeature)->get('/settings/assets')->assertForbidden();

        // Staff boleh lihat dan edit, tetapi tidak boleh hapus.
        $staff = User::factory()->create(['role' => User::ROLE_STAFF]);
        $this->actingAs($staff)->get('/settings/assets')->assertOk();
        $this->actingAs($staff)
            ->patch("/settings/assets/{$asset->id}", $this->payload(['location' => 'Updated']))
            ->assertRedirect();
        $this->actingAs($staff)->delete("/settings/assets/{$asset->id}")->assertForbidden();

        // Manager boleh hapus.
        $manager = User::factory()->create([
            'role' => User::ROLE_MANAGER,
            'department_id' => $department->id,
        ]);
        $this->actingAs($manager)->delete("/settings/assets/{$asset->id}")->assertRedirect();

        $this->assertDatabaseMissing('assets', ['id' => $asset->id]);
    }

    public function test_superuser_can_create_an_asset(): void
    {
        $department = Department::create(['name' => 'IT']);
        $this->masterData();

        $this->actingAs($this->superuser())
            ->post('/settings/assets', $this->payload(['department_id' => $department->id]))
            ->assertRedirect();

        $this->assertDatabaseHas('assets', [
            'asset_id' => 'EDP-AST-COM-029',
            'department_id' => $department->id,
            'category' => 'Computer',
            'status' => Asset::STATUS_ACTIVE,
        ]);
    }

    public function test_asset_id_must_be_unique(): void
    {
        $this->masterData();
        Asset::create($this->payload());

        $this->actingAs($this->superuser())
            ->post('/settings/assets', $this->payload(['category' => 'Printer']))
            ->assertSessionHasErrors('asset_id');
    }

    public function test_superuser_can_update_an_asset(): void
    {
        $this->masterData();
        $asset = Asset::create($this->payload());

        $this->actingAs($this->superuser())
            ->patch("/settings/assets/{$asset->id}", $this->payload([
                'asset_id' => 'EDP-AST-COM-030',
                'status' => Asset::STATUS_MAINTENANCE,
            ]))
            ->assertRedirect();

        $this->assertDatabaseHas('assets', [
            'id' => $asset->id,
            'asset_id' => 'EDP-AST-COM-030',
            'status' => Asset::STATUS_MAINTENANCE,
        ]);
    }

    public function test_superuser_can_delete_an_asset(): void
    {
        $asset = Asset::create($this->payload());

        $this->actingAs($this->superuser())
            ->delete("/settings/assets/{$asset->id}")
            ->assertRedirect();

        $this->assertDatabaseMissing('assets', ['id' => $asset->id]);
    }

    public function test_assets_can_be_filtered_and_searched(): void
    {
        $it = Department::create(['name' => 'IT']);
        $qa = Department::create(['name' => 'Quality Assurance']);

        Asset::create($this->payload([
            'asset_id' => 'EDP-AST-COM-001',
            'department_id' => $it->id,
            'status' => Asset::STATUS_ACTIVE,
            'printed_at' => now(),
        ]));
        Asset::create($this->payload([
            'asset_id' => 'EDP-AST-COM-002',
            'department_id' => $qa->id,
            'status' => Asset::STATUS_INACTIVE,
            'printed_at' => null,
            'pic_name' => 'Rony',
        ]));

        $superuser = $this->superuser();

        $this->actingAs($superuser)
            ->get("/settings/assets?department_id={$it->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->has('assets', 1)
                ->where('assets.0.assetId', 'EDP-AST-COM-001'));

        $this->actingAs($superuser)
            ->get('/settings/assets?printed=unprinted')
            ->assertInertia(fn (Assert $page) => $page
                ->has('assets', 1)
                ->where('assets.0.assetId', 'EDP-AST-COM-002'));

        $this->actingAs($superuser)
            ->get('/settings/assets?search_by=pic_name&search=Ron')
            ->assertInertia(fn (Assert $page) => $page
                ->has('assets', 1)
                ->where('assets.0.assetId', 'EDP-AST-COM-002'));

        // Pencarian default mencakup semua field (seperti kotak search di UI).
        $this->actingAs($superuser)
            ->get('/settings/assets?search=Ron')
            ->assertInertia(fn (Assert $page) => $page
                ->has('assets', 1)
                ->where('assets.0.assetId', 'EDP-AST-COM-002'));
    }

    public function test_category_and_sub_category_must_come_from_master_asset(): void
    {
        AssetCategory::create(['name' => 'Computer']);
        $printer = AssetCategory::create(['name' => 'Printer']);
        AssetSubCategory::create([
            'asset_category_id' => $printer->id,
            'code' => 'INK',
            'name' => 'Inkjet',
        ]);

        $this->actingAs($this->superuser())
            ->post('/settings/assets', $this->payload(['category' => 'Unknown', 'sub_category' => null]))
            ->assertSessionHasErrors('category');

        $this->actingAs($this->superuser())
            ->post('/settings/assets', $this->payload(['category' => 'Computer', 'sub_category' => 'Inkjet']))
            ->assertSessionHasErrors('sub_category');
    }

    public function test_superuser_can_view_the_asset_overview(): void
    {
        Asset::create($this->payload(['status' => Asset::STATUS_ACTIVE, 'printed_at' => null]));
        Asset::create($this->payload([
            'asset_id' => 'EDP-AST-COM-002',
            'status' => Asset::STATUS_MAINTENANCE,
            'printed_at' => now(),
        ]));

        $this->actingAs($this->superuser())
            ->get('/settings/assets/overview')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Assets/Overview')
                ->where('total', 2)
                ->where('printed', 1)
                ->where('statusCounts.0.status', Asset::STATUS_ACTIVE)
                ->where('statusCounts.0.count', 1)
                ->where('statusCounts.2.status', Asset::STATUS_MAINTENANCE)
                ->where('statusCounts.2.count', 1)
                ->has('categoryCounts')
                ->has('departmentCounts')
                ->has('recent', 2));
    }

    public function test_superuser_can_export_assets_as_excel(): void
    {
        Asset::create($this->payload());

        $response = $this->actingAs($this->superuser())->get('/settings/assets/export');

        $response->assertOk();
        $this->assertStringContainsString(
            'spreadsheetml',
            (string) $response->headers->get('content-type'),
        );

        $content = (string) $response->streamedContent();
        $this->assertStringStartsWith('PK', $content);

        $path = tempnam(sys_get_temp_dir(), 'asset-export');
        file_put_contents($path, $content);

        $sheet = IOFactory::load($path)->getActiveSheet();

        $this->assertSame('No', $sheet->getCell('A1')->getValue());
        $this->assertSame('Asset Id', $sheet->getCell('F1')->getValue());
        $this->assertSame('EDP-AST-COM-029', $sheet->getCell('F2')->getValue());
        $this->assertSame('Computer', $sheet->getCell('B2')->getValue());
        // Header Excel memakai hijau Excel, bukan biru brand.
        $this->assertSame('FF217346', $sheet->getStyle('A1')->getFill()->getStartColor()->getARGB());

        unlink($path);
    }
}
