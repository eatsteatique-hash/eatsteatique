<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $path = base_path('docs/coffeeshop_seed_menu.sql');
        if (! is_file($path)) {
            throw new RuntimeException('Menu seed file not found at docs/coffeeshop_seed_menu.sql.');
        }
        if (DB::connection()->getDriverName() !== 'mysql') {
            throw new RuntimeException('The provided menu seed SQL requires MySQL or MariaDB.');
        }
        $sql = file_get_contents($path);
        $sql = preg_replace('/--\s*-+\s*\R--\s*Quick check.*$/s', '', $sql);
        $sql = preg_replace('/^\s*USE\s+coffeeshop\s*;?/im', '', $sql);
        $statements = preg_split('/;\s*(?=\r?\n|$)/', $sql);
        foreach ($statements as $statement) {
            $statement = trim($statement);
            if ($statement === '') {
                continue;
            }

            DB::unprepared(rtrim($statement, ';'));
        }
        $expected = ['categories' => 11, 'sizes' => 6, 'products' => 89, 'product_variants' => 173, 'addons' => 2, 'category_addons' => 3, 'discounts' => 2];
        foreach ($expected as $table => $count) {
            $actual = DB::table($table)->count();
            if ($actual !== $count) {
                throw new RuntimeException("Seed count mismatch for {$table}: expected {$count}, got {$actual}.");
            }
        }
        $this->call(AdminSeeder::class);
    }
}
