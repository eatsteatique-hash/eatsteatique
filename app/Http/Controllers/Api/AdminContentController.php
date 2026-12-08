<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\DeleteProductRequest;
use App\Http\Requests\StoreAnnouncementRequest;
use App\Http\Requests\StoreCategoryRequest;
use App\Http\Requests\StoreProductRequest;
use App\Http\Requests\StoreVariantRequest;
use App\Http\Requests\UpdateAnnouncementRequest;
use App\Http\Requests\UpdateCategoryRequest;
use App\Http\Requests\UpdateProductRequest;
use App\Http\Requests\UpdateVariantRequest;
use App\Http\Resources\MenuCategoryResource;
use App\Models\Announcement;
use App\Models\Category;
use App\Models\Discount;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Size;
use Illuminate\Support\Facades\DB;

class AdminContentController extends Controller
{
    public function counterMenu()
    {
        $rows = Category::where('is_active', 1)->with([
            'products' => fn ($query) => $query->where('is_available', 1)
                ->whereHas('variants', fn ($variants) => $variants->where('is_available', 1))
                ->with(['variants' => fn ($variants) => $variants->where('is_available', 1)->with('size')->orderBy('id')])
                ->orderBy('sort_order'),
            'addons' => fn ($query) => $query->where('is_active', 1),
        ])->orderBy('display_order')->get();

        return MenuCategoryResource::collection($rows)->additional(['success' => true]);
    }

    public function announcements()
    {
        return response()->json(['data' => Announcement::orderByDesc('created_at')->paginate(20)]);
    }

    public function createAnnouncement(StoreAnnouncementRequest $r)
    {
        $data = $r->validated();
        $data['created_by'] = $r->user()->id;

        return response()->json(['data' => Announcement::create($data)], 201);
    }

    public function updateAnnouncement(UpdateAnnouncementRequest $r, Announcement $announcement)
    {
        $announcement->update($r->validated());

        return response()->json(['data' => $announcement]);
    }

    public function publish(Announcement $announcement)
    {
        $announcement->update(['is_published' => true, 'published_at' => $announcement->published_at ?? now()]);

        return response()->json(['data' => $announcement]);
    }

    public function unpublish(Announcement $announcement)
    {
        $announcement->update(['is_published' => false]);

        return response()->json(['data' => $announcement]);
    }

    public function deleteAnnouncement(Announcement $announcement)
    {
        $announcement->delete();

        return response()->json(['message' => 'Announcement deleted.']);
    }

    public function categories()
    {
        return response()->json(['data' => Category::withCount('products')->orderBy('display_order')->get()]);
    }

    public function sizes()
    {
        return response()->json(['data' => Size::orderBy('sort_order')->get(['id', 'code', 'name', 'volume_oz'])]);
    }

    public function discounts()
    {
        return response()->json(['data' => Discount::where('is_active', 1)->orderBy('name')->get(['id', 'name', 'type', 'value', 'requires_id'])]);
    }

    public function products()
    {
        return response()->json(['data' => Product::with(['category', 'variants.size'])->orderBy('name')->paginate(100)]);
    }

    public function createCategory(StoreCategoryRequest $r)
    {
        return response()->json(['data' => Category::create($r->validated())], 201);
    }

    public function updateCategory(UpdateCategoryRequest $r, Category $category)
    {
        $category->update($r->validated());

        return response()->json(['data' => $category]);
    }

    public function createProduct(StoreProductRequest $r)
    {
        $data = $r->validated();
        $variants = $data['variants'];
        unset($data['variants']);
        $product = DB::transaction(function () use ($data, $variants) {
            $product = Product::create($data);
            foreach ($variants as $variant) {
                $product->variants()->create($variant);
            }

            return $product->load(['category', 'variants.size']);
        });

        return response()->json(['data' => $product], 201);
    }

    public function updateProduct(UpdateProductRequest $r, Product $product)
    {
        $data = $r->validated();
        $variants = $data['variants'] ?? null;
        unset($data['variants']);
        $product = DB::transaction(function () use ($product, $data, $variants) {
            $product->update($data);
            if ($variants !== null) {
                $kept = [];
                foreach ($variants as $variant) {
                    $row = $product->variants()->updateOrCreate(['size_id' => $variant['size_id'], 'temperature' => $variant['temperature']], $variant);
                    $kept[] = $row->id;
                }

                $product->variants()->whereNotIn('id', $kept)->delete();
            }

            return $product->load(['category', 'variants.size']);
        });

        return response()->json(['data' => $product]);
    }

    public function deleteProduct(DeleteProductRequest $request, Product $product)
    {
        $product->delete();

        return response()->json(['message' => 'Product deleted.']);
    }

    public function createVariant(StoreVariantRequest $r, Product $product)
    {
        $variant = $product->variants()->create($r->validated());

        return response()->json(['data' => $variant], 201);
    }

    public function updateVariant(UpdateVariantRequest $r, ProductVariant $variant)
    {
        $variant->update($r->validated());

        return response()->json(['data' => $variant]);
    }
}
