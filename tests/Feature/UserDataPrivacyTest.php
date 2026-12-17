<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserDataPrivacyTest extends TestCase
{
    use RefreshDatabase;

    public function test_personal_fields_are_hidden_from_user_serialization(): void
    {
        $user = User::factory()->create([
            'email' => 'budi@example.com',
            'nik' => '3171234567890001',
            'phone' => '08123456789',
            'grade' => '1E',
        ]);

        $serialized = $user->toArray();

        foreach (['email', 'nik', 'phone', 'grade'] as $field) {
            $this->assertArrayNotHasKey($field, $serialized);
        }

        // Halaman yang berhak memakai pemetaan eksplisit, bukan serialisasi model.
        $this->assertSame('3171234567890001', $user->only(['nik'])['nik']);
    }
}
