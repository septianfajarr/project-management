<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('position', 100)->nullable();
            $table->string('employee_status', 100)->nullable();
            $table->date('joined_at')->nullable();
            $table->string('leader_nik', 32)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['position', 'employee_status', 'joined_at', 'leader_nik']);
        });
    }
};
