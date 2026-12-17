<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $duplicates = DB::table('users')
            ->selectRaw('lower(username) as normalized')
            ->groupByRaw('lower(username)')
            ->havingRaw('count(*) > 1')
            ->pluck('normalized');

        if ($duplicates->isNotEmpty()) {
            throw new RuntimeException('Cannot normalize usernames. Duplicates: '.$duplicates->implode(', '));
        }

        DB::table('users')->update(['username' => DB::raw('lower(username)')]);

        DB::statement('CREATE UNIQUE INDEX users_username_lower_unique ON users (lower(username))');
    }

    public function down(): void
    {
        // Original casing cannot be restored after normalization.
        DB::statement('DROP INDEX IF EXISTS users_username_lower_unique');
    }
};
