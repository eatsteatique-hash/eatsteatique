<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class InventoryDashboardRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'month' => ['sometimes', 'date_format:Y-m'],
            'week_start' => ['sometimes', 'date_format:Y-m-d'],
            'item_id' => ['sometimes', 'nullable', 'integer', 'exists:inventory_items,id'],
        ];
    }
}
