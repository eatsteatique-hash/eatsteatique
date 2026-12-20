<?php

namespace Database\Seeders;

use App\Models\InventoryItem;
use App\Models\InventoryStore;
use Illuminate\Database\Seeder;

class InventoryItemsSeeder extends Seeder
{
    private const UNCLEAR = 'Needs confirmation with client (handwriting unclear).';

    private const STORE_UNCLEAR = 'Needs confirmation with client (handwriting unclear); confirm store.';

    private const BOLASAN_STORE_CHECK = 'Confirm which store sells this.';

    public function run(): void
    {
        $lists = $this->itemsByStore();

        foreach ($lists as $sortOrder => [$storeName, $items]) {
            $store = InventoryStore::updateOrCreate(
                ['name' => $storeName],
                ['sort_order' => $sortOrder + 1],
            );

            foreach ($items as [$name, $notes]) {
                // current_stock is intentionally omitted: rerunning this seeder never resets stock or creates movements.
                $item = InventoryItem::withTrashed()->firstOrNew(['store_id' => $store->id, 'name' => $name]);
                if (! $item->exists) {
                    $item->unit = self::suggestedUnit($name);
                    $item->reorder_level = '0.00';
                } elseif (
                    $item->unit === 'pcs'
                    && bccomp((string) $item->current_stock, '0.00', 2) === 0
                    && bccomp((string) $item->reorder_level, '0.00', 2) === 0
                    && $item->unit_cost === null
                    && ! $item->movements()->exists()
                ) {
                    // Only migrate untouched seed rows from the old generic unit default.
                    $item->unit = self::suggestedUnit($name);
                }
                $item->notes = $notes;
                $item->save();
            }
        }
    }

    private static function suggestedUnit(string $name): string
    {
        $name = strtolower((string) preg_replace('/ \((fruit|milk tea) flavor\)$/i', '', $name));
        $units = [
            'g' => ['sesame seeds', 'dried parsley', 'fried garlic', 'garlic powder', 'black tea', 'cinnamon', 'pepper', 'salt', 'choco chips', 'crush oreo'],
            'kg' => ['coffee beans', 'brown sugar', 'cornstarch', 'butter', 'cheese bar', 'sour cream', 'nata', 'pearl', 'bread crumbs', 'bacon', 'ham', 'spam', 'chicken pop corn', 'chicken fillet', 'sisig', 'hungarian', 'tapa', 'pork chop', 'beef grounds', 'crabstick', 'kamatis', 'pipino', 'white onions', 'kalamansi', 'tocino'],
            'L' => ['fresh milk', 'oil'],
            'ml' => ['caramel syrup', 'chocolate syrup', 'ube syrup', 'milk essence', 'green apple', 'strawberry', 'passion fruit', 'mixed berries', 'lemon', 'mango', 'lychee', 'blueberry', 'black forest', 'matcha', 'avocado', 'wintermelon', 'taro', 'java chip', 'dark choco', 'okinawa', 'hazelnut', "cookies n' cream", 'chocolate', 'mocha', 'red velvet', 'cheesecake'],
            'bottle' => ['ketchup', 'mayonnaise', 'soy sauce', 'vinegar', 'bbq', 'honey butter', 'buffalo', 'yangnyeom', 'strawberry jam', 'tomato paste', 'tomato sauce', 'oyster sauce', 'zonrox', 'wilkins'],
            'pack' => ['whip it', 'ketchup sachet', 'hot sauce sachet', 'nachos', 'frappe base', 'cheese slice', 'buns', 'magic sarap', 'kari', 'snowbe', 'nestle cream', 'kimchi'],
            'can' => ['sprite'],
            'bunch' => ['onion leaves'],
            'loaf' => ['sliced bread'],
        ];

        foreach ($units as $unit => $names) {
            if (in_array($name, $names, true)) return $unit;
        }

        return 'pcs';
    }

    /** @return array<int, array{0: string, 1: array<int, array{0: string, 1: ?string}>}> */
    private function itemsByStore(): array
    {
        $make = static fn (string $name, ?string $notes = null): array => [$name, $notes];
        $bolasanCheck = static fn (string $name): array => [$name, self::BOLASAN_STORE_CHECK];
        $unclear = static fn (string $name): array => [$name, self::UNCLEAR];
        $storeUnclear = static fn (string $name): array => [$name, self::STORE_UNCLEAR];

        return [
            ['North Link', [$make('Coffee beans')]],
            ['Bolasan', [
                $make('Sesame seeds'), $make('Dried parsley'), $make('Fried garlic'), $make('Garlic powder'), $unclear('Chismiss'),
                $make('Sour cream'), $make('BBQ'), $make('Honey butter'), $make('Buffalo'), $make('Yangnyeom'),
                $make('Brown sugar'), $make('Whip it'), $make('Ketchup sachet'), $make('Hot sauce sachet'), $make('Mayonnaise'),
                $make('Ketchup'), $make('Soy sauce'), $make('Vinegar'), $make('Cornstarch'), $make('Black tea'), $make('Cheese slice'),
                $make('Butter'), $make('Cheese bar'), $make('Caramel syrup'), $make('Chocolate syrup'), $make('Ube syrup'),
                $make('Fresh milk'), $make('Cinnamon'), $make('Strawberry jam'), $make('Nata'), $make('Frappe base'), $make('Crush Oreo'),
                $make('Milk essence'), $make('Pearl'),
                ...array_map($bolasanCheck, ['Green apple (fruit flavor)', 'Strawberry (fruit flavor)', 'Passion fruit (fruit flavor)', 'Mixed berries (fruit flavor)', 'Lemon (fruit flavor)', 'Mango (fruit flavor)', 'Lychee (fruit flavor)', 'Blueberry (fruit flavor)']),
                ...array_map($bolasanCheck, ['Black forest (milk tea flavor)', 'Strawberry (milk tea flavor)', 'Matcha (milk tea flavor)', 'Avocado (milk tea flavor)', 'Wintermelon (milk tea flavor)', 'Taro (milk tea flavor)', 'Java chip (milk tea flavor)', 'Dark choco (milk tea flavor)', 'Okinawa (milk tea flavor)', 'Hazelnut (milk tea flavor)', "Cookies n' cream (milk tea flavor)", 'Chocolate (milk tea flavor)', 'Mocha (milk tea flavor)', 'Red velvet (milk tea flavor)', 'Cheesecake (milk tea flavor)']),
                $make('Nachos'), $unclear('Jin Ramen'), $unclear('Strawfers'),
                $make('Oil'), $make('Bread crumbs'), $make('Tomato paste'), $make('Tomato sauce'), $unclear('Crispy Fry'), $unclear('Crispy Fry spicy'), $unclear('Crispy Fry garlic'),
                ...array_map($bolasanCheck, ['Bacon', 'Ham', 'Spam', 'Chicken pop corn', 'Chicken fillet', 'Sisig', 'Hungarian', 'Tapa', 'Pork chop', 'Beef grounds', 'Crabstick']),
            ]],
            ['Market', [
                $make('Egg'), $make('Onion leaves'), $make('Kamatis'), $make('Pipino'), $make('White onions'), $make('Kalamansi'),
                $make('Siomai'), $make('Fish ball'), $make('Kikiam'), $make('Squid ball'), $make('Pepper'), $make('Salt'),
                $storeUnclear('Sprite'), $storeUnclear('Wilkins'),
            ]],
            ['Pure Gold', [
                $unclear('Oyster sauce'), $make('Buns'), $unclear('Knorr beef'), $make('Magic Sarap'), $unclear('Kari'), $make('Zonrox'),
                $unclear('Snowbe'), $make('Sliced bread'), $make('Soy sauce'), $make('Vinegar'), $make('Choco chips'),
                $unclear('Unidentified item (Classic | Jumbo)'), $make('Nestle cream'), $unclear('Pham'), $make('Kimchi'),
            ]],
            ['Pampanga', [$make('Tocino'), $make('Patty')]],
            ['Disposables', [
                $make('12 oz cup'), $make('16 oz cup'), $make('22 oz cup'), $make('Hot coffee cup'), $make('Coffee lid'), $make('Flat lid'),
                $make('Dome lid'), $make('Spoon'), $make('Siomai plate'), $unclear('Toothpick'),
                $make('Plastic bag S'), $make('Plastic bag M'), $make('Plastic bag L'),
                $make('Double T.O'), $make('Single T.O'), $make('Thin straw'), $make('Boba straw'), $make('Chicken box'), $make('Lunch box'),
                $unclear('320cc pints'), $unclear('520cc F-shot box'), $make('Burger box'), $unclear('Hole cup'), $unclear('Brown 750cc ramen box'),
                $make('Tissue'), $make('Plastic portion'), $make('Sticker logo'), $make('Burger wrapper'),
            ]],
            ['Office', [$make('Receipt'), $make('Sticky notes'), $make('Pentel pen'), $make('Pen'), $make('Tape'), $make('Stapler')]],
        ];
    }
}
