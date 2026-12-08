<?php

namespace App\Http\Requests;

use App\Rules\AllowedImageHost;
use Illuminate\Foundation\Http\FormRequest;

class UpdateAnnouncementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'required', 'string', 'max:150'],
            'body' => ['sometimes', 'required', 'string'],
            'type' => ['sometimes', 'in:news,promo,menu_update,closure'],
            'image_url' => ['nullable', 'url', 'max:255', new AllowedImageHost],
            'image_urls' => ['sometimes', 'array', 'max:30'],
            'image_urls.*' => ['required', 'url', 'max:255', new AllowedImageHost],
            'is_pinned' => ['sometimes', 'boolean'],
            'is_published' => ['sometimes', 'boolean'],
            'published_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date', 'after:published_at'],
        ];
    }
}
