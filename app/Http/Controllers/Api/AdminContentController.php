<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use App\Http\Requests\{StoreAnnouncementRequest,UpdateAnnouncementRequest,StoreCategoryRequest,UpdateCategoryRequest,StoreProductRequest,UpdateProductRequest,StoreVariantRequest,UpdateVariantRequest};
use App\Models\{Announcement,Category,Product,ProductVariant};
use Illuminate\Http\Request;
class AdminContentController extends Controller
{
 public function announcements(){return response()->json(['data'=>Announcement::orderByDesc('created_at')->paginate(20)]);}
 public function createAnnouncement(StoreAnnouncementRequest $r){$data=$r->validated();$data['created_by']=$r->user()->id;return response()->json(['data'=>Announcement::create($data)],201);}
 public function updateAnnouncement(UpdateAnnouncementRequest $r,Announcement $announcement){$announcement->update($r->validated());return response()->json(['data'=>$announcement]);}
 public function publish(Announcement $announcement){$announcement->update(['is_published'=>true,'published_at'=>$announcement->published_at??now()]);return response()->json(['data'=>$announcement]);}
 public function unpublish(Announcement $announcement){$announcement->update(['is_published'=>false]);return response()->json(['data'=>$announcement]);}
 public function deleteAnnouncement(Announcement $announcement){$announcement->delete();return response()->json(['message'=>'Announcement deleted.']);}
 public function categories(){return response()->json(['data'=>Category::withCount('products')->orderBy('display_order')->get()]);}
 public function discounts(){return response()->json(['data'=>\App\Models\Discount::where('is_active',1)->orderBy('name')->get(['id','name','type','value','requires_id'])]);}
 public function products(){return response()->json(['data'=>Product::with(['category','variants.size'])->orderBy('name')->paginate(50)]);}
 public function createCategory(StoreCategoryRequest $r){return response()->json(['data'=>Category::create($r->validated())],201);}
 public function updateCategory(UpdateCategoryRequest $r,Category $category){$category->update($r->validated());return response()->json(['data'=>$category]);}
 public function createProduct(StoreProductRequest $r){$product=Product::create($r->validated());return response()->json(['data'=>$product],201);}
 public function updateProduct(UpdateProductRequest $r,Product $product){$product->update($r->validated());return response()->json(['data'=>$product]);}
 public function createVariant(StoreVariantRequest $r,Product $product){$variant=$product->variants()->create($r->validated());return response()->json(['data'=>$variant],201);}
 public function updateVariant(UpdateVariantRequest $r,ProductVariant $variant){$variant->update($r->validated());return response()->json(['data'=>$variant]);}
}
