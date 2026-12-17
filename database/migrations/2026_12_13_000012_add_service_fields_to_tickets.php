<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->string('difficulty', 20)->default('Medium')->index();
            $table->string('category', 30)->default('incident')->index();
            $table->unsignedTinyInteger('csat')->nullable();
            $table->timestamp('first_response_at')->nullable();
            $table->text('closed_reason')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->dropColumn(['difficulty', 'category', 'csat', 'first_response_at', 'closed_reason']);
        });
    }
};
