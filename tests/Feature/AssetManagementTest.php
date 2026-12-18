<?php

namespace Tests\Feature;

use App\Models\Asset;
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

    public function test_non_superusers_cannot_access_assets(): void
    {
        foreach ([User::ROLE_MANAGER, User::ROLE_STAFF, User::ROLE_OPERATOR] as $role) {
            $user = User::factory()->create(['role' => $role]);

            $this->actingAs($user)->get('/settings/assets')->assertForbidden();
        }
    }

    public function test_superuser_can_create_an_asset(): void
    {
        $department = Department::create(['name' => 'IT']);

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
        Asset::create($this->payload());

        $this->actingAs($this->superuser())
            ->post('/settings/assets', $this->payload(['category' => 'Printer']))
            ->assertSessionHasErrors('asset_id');
    }

    public function test_superuser_can_update_an_asset(): void
    {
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
