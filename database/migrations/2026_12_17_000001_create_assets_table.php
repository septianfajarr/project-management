<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('assets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('department_id')->nullable()->constrained()->nullOnDelete();
            $table->string('category', 100);
            $table->string('sub_category', 100)->nullable();
            $table->string('plant', 100)->nullable();
            $table->string('asset_id', 100)->unique();
            $table->string('asset_no', 100)->nullable();
            $table->date('rev_date')->nullable();
            $table->string('location')->nullable();
            $table->string('pic', 150)->nullable();
            $table->string('pic_name', 150)->nullable();
            $table->string('mac_address', 64)->nullable();
            $table->string('ip_address', 64)->nullable();
            $table->string('status', 30)->default('Active');
            $table->timestamp('printed_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('category');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('assets');
    }
};
