<?php

namespace Database\Factories;

use App\Models\User;
use App\Support\Features;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'username' => fake()->unique()->userName(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'role' => User::ROLE_STAFF,
            'status' => User::STATUS_ACTIVE,
            'reviewed_at' => now(),
            'features' => array_keys(Features::all()),
            'remember_token' => Str::random(10),
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    public function superuser(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => User::ROLE_SUPERUSER,
        ]);
    }

    public function pending(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => null,
            'status' => User::STATUS_PENDING,
            'reviewed_at' => null,
            'reviewed_by' => null,
        ]);
    }
}
