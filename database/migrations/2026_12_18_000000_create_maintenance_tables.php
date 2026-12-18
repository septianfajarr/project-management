<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('maintenance_units', function (Blueprint $table) {
            $table->id();
            $table->string('type', 20)->index(); // doorlock | cctv | pc
            $table->string('code', 60)->unique();
            $table->string('name', 150);
            $table->string('location', 150)->nullable();
            $table->json('meta')->nullable();
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('maintenance_schedules', function (Blueprint $table) {
            $table->id();
            $table->string('type', 20)->index();
            $table->string('name', 150);
            $table->string('frequency', 20)->default('daily'); // daily | weekly | monthly
            $table->json('checklist');
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('maintenance_tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('maintenance_unit_id')->constrained()->cascadeOnDelete();
            $table->foreignId('maintenance_schedule_id')->constrained()->cascadeOnDelete();
            $table->date('due_date');
            $table->string('status', 20)->default('pending'); // pending | done
            $table->foreignId('checked_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('checked_at')->nullable();
            $table->text('notes')->nullable();
            $table->json('results')->nullable();
            $table->timestamps();

            $table->unique(['maintenance_unit_id', 'maintenance_schedule_id', 'due_date'], 'maintenance_task_unique');
        });

        Schema::create('maintenance_change_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('maintenance_unit_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('component', 100);
            $table->string('old_value', 150)->nullable();
            $table->string('new_value', 150)->nullable();
            $table->text('reason')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('maintenance_change_logs');
        Schema::dropIfExists('maintenance_tasks');
        Schema::dropIfExists('maintenance_schedules');
        Schema::dropIfExists('maintenance_units');
    }
};
