<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ticket_queue_calls', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_id')->constrained()->cascadeOnDelete();
            $table->foreignId('called_by')->constrained('users')->nullOnDelete();
            $table->timestamp('called_at')->useCurrent();
            $table->enum('status', ['called', 'served', 'skipped'])->default('called');
            $table->timestamp('served_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['ticket_id', 'status']);
            $table->index('called_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ticket_queue_calls');
    }
};
