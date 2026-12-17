<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('activity_logs', function (Blueprint $table) {
            $table->index(['department_id', 'created_at']);
            $table->index(['archived_at', 'created_at']);
        });

        Schema::table('work_activities', function (Blueprint $table) {
            $table->index(['module', 'occurred_at']);
            $table->index(['department_id', 'occurred_at']);
            $table->index(['assignee_id', 'occurred_at']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->index('department_id');
            $table->index('division_id');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['department_id']);
            $table->dropIndex(['division_id']);
        });

        Schema::table('work_activities', function (Blueprint $table) {
            $table->dropIndex(['module', 'occurred_at']);
            $table->dropIndex(['department_id', 'occurred_at']);
            $table->dropIndex(['assignee_id', 'occurred_at']);
        });

        Schema::table('activity_logs', function (Blueprint $table) {
            $table->dropIndex(['department_id', 'created_at']);
            $table->dropIndex(['archived_at', 'created_at']);
        });
    }
};
