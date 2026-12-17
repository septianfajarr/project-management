<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_cannot_access_profile(): void
    {
        $this->get('/profile')->assertRedirect(route('login'));
    }

    public function test_user_can_view_profile_page(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->get('/profile')->assertOk();
    }

    public function test_regular_user_cannot_update_their_phone_number(): void
    {
        $user = User::factory()->create(['phone' => '0800000000']);

        $this->actingAs($user)
            ->patch('/profile', ['phone' => '08123456789'])
            ->assertForbidden();

        $this->assertSame('0800000000', $user->refresh()->phone);
    }

    public function test_superuser_can_update_their_phone_number(): void
    {
        $user = User::factory()->superuser()->create(['phone' => null]);

        $this->actingAs($user)
            ->patch('/profile', ['phone' => '08123456789'])
            ->assertRedirect();

        $this->assertSame('08123456789', $user->refresh()->phone);
    }

    public function test_superuser_cannot_change_name_username_or_email_through_profile_update(): void
    {
        $user = User::factory()->superuser()->create([
            'name' => 'Nama Lama',
            'username' => 'nama.lama',
            'email' => 'lama@example.com',
        ]);

        $this->actingAs($user)
            ->patch('/profile', [
                'name' => 'Nama Baru',
                'username' => 'nama.baru',
                'email' => 'baru@example.com',
                'phone' => '08123456789',
            ])
            ->assertRedirect();

        $user->refresh();

        $this->assertSame('Nama Lama', $user->name);
        $this->assertSame('nama.lama', $user->username);
        $this->assertSame('lama@example.com', $user->email);
        $this->assertSame('08123456789', $user->phone);
    }

    public function test_superuser_cannot_change_nik_or_role_through_profile_update(): void
    {
        $user = User::factory()->superuser()->create([
            'nik' => '0122.4656',
            'role' => User::ROLE_SUPERUSER,
        ]);

        $this->actingAs($user)
            ->patch('/profile', [
                'nik' => '9999.9999',
                'role' => User::ROLE_STAFF,
            ])
            ->assertRedirect();

        $user->refresh();

        $this->assertSame('0122.4656', $user->nik);
        $this->assertSame(User::ROLE_SUPERUSER, $user->role);
    }

    public function test_regular_user_cannot_upload_or_remove_an_avatar(): void
    {
        Storage::fake('public');

        $user = User::factory()->create(['avatar_path' => 'avatars/old.jpg']);
        Storage::disk('public')->put('avatars/old.jpg', 'fake');

        $this->actingAs($user)
            ->post('/profile/avatar', ['avatar' => UploadedFile::fake()->image('avatar.jpg')])
            ->assertForbidden();

        $this->actingAs($user)->delete('/profile/avatar')->assertForbidden();

        $this->assertSame('avatars/old.jpg', $user->refresh()->avatar_path);
        Storage::disk('public')->assertExists('avatars/old.jpg');
    }

    public function test_superuser_can_upload_an_avatar(): void
    {
        Storage::fake('public');

        $user = User::factory()->superuser()->create();
        $file = UploadedFile::fake()->image('avatar.jpg');

        $this->actingAs($user)->post('/profile/avatar', ['avatar' => $file])->assertRedirect();

        $user->refresh();

        $this->assertNotNull($user->avatar_path);
        Storage::disk('public')->assertExists($user->avatar_path);
    }

    public function test_superuser_can_remove_their_avatar(): void
    {
        Storage::fake('public');

        $user = User::factory()->superuser()->create(['avatar_path' => 'avatars/old.jpg']);
        Storage::disk('public')->put('avatars/old.jpg', 'fake');

        $this->actingAs($user)->delete('/profile/avatar')->assertRedirect();

        $this->assertNull($user->refresh()->avatar_path);
        Storage::disk('public')->assertMissing('avatars/old.jpg');
    }
}
