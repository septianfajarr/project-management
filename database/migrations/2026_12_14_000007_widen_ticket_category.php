<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Kategori dari API Trisco bisa lebih panjang dari 30 karakter.
        Schema::table('tickets', function (Blueprint $table) {
            $table->string('category', 100)->default('incident')->change();
        });
    }

    public function down(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->string('category', 30)->default('incident')->change();
        });
    }
};
