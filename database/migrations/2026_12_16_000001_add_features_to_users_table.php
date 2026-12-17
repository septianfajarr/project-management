<?php

use App\Support\Features;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->json('features')->nullable()->after('manage_ticket');
        });

        // User yang sudah ada tetap bisa memakai fitur lamanya sampai diatur ulang.
        DB::table('users')->update(['features' => json_encode(array_keys(Features::all()))]);
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('features');
        });
    }
};
