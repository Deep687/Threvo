<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('workspace_user', function (Blueprint $table) {
            $table->timestampTz('suspended_at')->nullable();
            $table->timestampTz('removed_at')->nullable();
            $table->unsignedInteger('revision')->default(0);
            $table->index(['workspace_id', 'role']);
        });
        Schema::table('workspace_invitations', function (Blueprint $table) {
            $table->unsignedInteger('revision')->default(0);
        });
        Schema::create('workspace_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 32);
            $table->string('subject');
            $table->string('reason', 500)->nullable();
            $table->timestampTz('created_at')->useCurrent();
            $table->index(['workspace_id', 'id']);
        });
    }

    public function down(): void
    {
        // Older code treats every pivot row as active. Fail closed on rollback.
        DB::table('workspace_user')->whereNotNull('suspended_at')->orWhereNotNull('removed_at')->delete();
        DB::table('workspace_user')->where('role', 'admin')->update(['role' => 'member']);
        Schema::dropIfExists('workspace_events');
        Schema::table('workspace_invitations', fn (Blueprint $table) => $table->dropColumn('revision'));
        Schema::table('workspace_user', function (Blueprint $table) {
            $table->dropIndex(['workspace_id', 'role']);
            $table->dropColumn(['revision', 'suspended_at', 'removed_at']);
        });
    }
};
