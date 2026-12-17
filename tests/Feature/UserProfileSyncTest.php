<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class UserProfileSyncTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function profile(array $overrides = []): array
    {
        return [
            'nik' => '0122.4656',
            'name' => 'SEPTIAN FAJAR RIANTO',
            'userWeb' => 'edp.septian',
            'Department' => 'IT',
            'Level' => '1E',
            'email' => 'septian.fajar@trisco.example',
            'phone2' => '082124802322',
            'Site' => 'Trisco 1',
            'Position' => 'IT Support',
            'EmployeeStatus' => 'Karyawan Tetap',
            'TglJoinTrisco' => '15 February 2021',
            'LeaderNik' => '0626.4983',
            'img_employee' => '',
            ...$overrides,
        ];
    }

    public function test_command_updates_identity_from_trisco_profile(): void
    {
        Department::create(['name' => 'IT']);

        $user = User::factory()->create([
            'username' => 'edp.septian',
            'nik' => '0122.4656',
            'name' => 'Septian',
            'email' => 'lama@example.com',
        ]);

        Http::fake([
            '*profile/getProfile/0122.4656' => Http::response([
                'message' => 'Success Get Profile',
                'data' => $this->profile(),
            ]),
        ]);

        $this->artisan('users:sync-profiles')->assertSuccessful();

        $user->refresh();

        $this->assertSame('Septian Fajar Rianto', $user->name);
        $this->assertSame('septian.fajar@trisco.example', $user->email);
        $this->assertSame('082124802322', $user->phone);
        $this->assertSame('Trisco 1', $user->site);
        $this->assertSame('IT Support', $user->position);
        $this->assertSame('Karyawan Tetap', $user->employee_status);
        $this->assertSame('2021-02-15', $user->joined_at?->toDateString());
        $this->assertSame('0626.4983', $user->leader_nik);
        $this->assertSame('1E', $user->grade);
        $this->assertSame('IT', $user->department?->name);
        $this->assertSame(1, Department::query()->count());
    }

    public function test_user_without_nik_is_skipped(): void
    {
        Http::fake();

        User::factory()->create(['username' => 'tanpa.nik', 'nik' => null]);

        $this->artisan('users:sync-profiles')->assertSuccessful();

        Http::assertNothingSent();
    }

    public function test_api_failure_keeps_existing_user_data(): void
    {
        Department::create(['name' => 'IT']);

        $user = User::factory()->create([
            'username' => 'edp.septian',
            'nik' => '0122.4656',
            'name' => 'Septian',
        ]);

        Http::fake(['*' => Http::response('error', 500)]);

        $this->artisan('users:sync-profiles')->assertSuccessful();

        $this->assertSame('Septian', $user->fresh()->name);
    }

    public function test_avatar_is_saved_when_user_has_none(): void
    {
        Storage::fake('public');
        Department::create(['name' => 'IT']);

        $user = User::factory()->create([
            'username' => 'edp.septian',
            'nik' => '0122.4656',
            'avatar_path' => null,
        ]);

        Http::fake([
            '*profile/getProfile/0122.4656' => Http::response([
                'message' => 'Success Get Profile',
                'data' => $this->profile(['img_employee' => $this->pngBase64()]),
            ]),
        ]);

        $this->artisan('users:sync-profiles')->assertSuccessful();

        $user->refresh();

        $this->assertNotNull($user->avatar_path);
        Storage::disk('public')->assertExists($user->avatar_path);
    }

    public function test_avatar_is_not_overwritten_when_user_already_has_one(): void
    {
        Storage::fake('public');
        Department::create(['name' => 'IT']);

        $user = User::factory()->create([
            'username' => 'edp.septian',
            'nik' => '0122.4656',
            'avatar_path' => 'avatars/milik-sendiri.png',
        ]);

        Http::fake([
            '*profile/getProfile/0122.4656' => Http::response([
                'message' => 'Success Get Profile',
                'data' => $this->profile(['img_employee' => $this->pngBase64()]),
            ]),
        ]);

        $this->artisan('users:sync-profiles')->assertSuccessful();

        $this->assertSame('avatars/milik-sendiri.png', $user->fresh()->avatar_path);
    }

    private function pngBase64(): string
    {
        // PNG 1x1 transparan.
        return 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    }
}
