<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_setup', function (Blueprint $table) {
            $table->unsignedTinyInteger('id')->primary();
            $table->string('invitation_hash', 64)->nullable();
            $table->string('session_hash', 64)->nullable();
            $table->string('email')->nullable();
            $table->text('encrypted_secret')->nullable();
            $table->timestampTz('expires_at')->nullable();
            $table->timestampTz('completed_at')->nullable();
        });

        // A permanent row makes concurrent first requests lock the same record.
        DB::table('admin_setup')->insert(['id' => 1]);
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_setup');
    }
};
