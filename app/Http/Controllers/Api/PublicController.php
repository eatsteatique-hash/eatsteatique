<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PublicMenuCategoryResource;
use App\Http\Resources\PublicAnnouncementResource;
use App\Models\Announcement;
use App\Models\Category;

class PublicController extends Controller
{
    public function menu()
    {
        $rows = Category::where('is_active', 1)->with(['products' => fn ($q) => $q->where('is_available', 1)->whereHas('variants', fn ($v) => $v->where('is_available', 1))->with(['variants' => fn ($v) => $v->where('is_available', 1)->with('size')->orderBy('id')])->orderBy('sort_order'), 'addons' => fn ($q) => $q->where('is_active', 1)])->orderBy('display_order')->get();

        return PublicMenuCategoryResource::collection($rows)->additional(['success' => true]);
    }

    public function announcements()
    {
        $rows = Announcement::where('is_published', 1)->where(fn ($q) => $q->whereNull('published_at')->orWhere('published_at', '<=', now()))->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))->orderByDesc('is_pinned')->orderByDesc('created_at')->get();

        return PublicAnnouncementResource::collection($rows);
    }

}
