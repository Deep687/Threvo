<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestampTz('suspended_at')->nullable();
            $table->text('admin_totp_secret')->nullable();
            $table->unsignedBigInteger('admin_totp_step')->default(0);
        });
        Schema::table('workspaces', function (Blueprint $table) {
            $table->timestampTz('suspended_at')->nullable();
        });
        Schema::create('admin_events', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('actor_id')->index();
            $table->string('action', 60);
            $table->string('target_type', 24);
            $table->unsignedBigInteger('target_id');
            $table->string('reason', 500)->nullable();
            $table->timestampTz('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_events');
        Schema::table('workspaces', fn (Blueprint $table) => $table->dropColumn('suspended_at'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['suspended_at', 'admin_totp_secret', 'admin_totp_step']));
    }
};
