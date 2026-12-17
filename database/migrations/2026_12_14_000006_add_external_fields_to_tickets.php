<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->string('external_source', 30)->nullable()->after('closed_reason');
            $table->string('external_id', 100)->nullable()->after('external_source');
            $table->string('external_status', 50)->nullable()->after('external_id');
            $table->json('external_payload')->nullable()->after('external_status');

            $table->unique(['external_source', 'external_id']);
        });
    }

    public function down(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->dropUnique(['external_source', 'external_id']);
            $table->dropColumn(['external_source', 'external_id', 'external_status', 'external_payload']);
        });
    }
};
