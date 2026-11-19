<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('pickup_code', 6)->nullable()->unique('uq_orders_pickup_code');
        });

        DB::table('orders')->select('id')->orderBy('id')->chunkById(500, function ($orders) {
            foreach ($orders as $order) {
                do {
                    $code = (string) random_int(100000, 999999);
                } while (DB::table('orders')->where('pickup_code', $code)->exists());

                DB::table('orders')->where('id', $order->id)->update(['pickup_code' => $code]);
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropUnique('uq_orders_pickup_code');
            $table->dropColumn('pickup_code');
        });
    }
};
