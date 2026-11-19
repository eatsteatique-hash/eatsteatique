<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StorePaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'method' => ['required', 'in:cash,gcash,card,other'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'reference_no' => ['nullable', 'string', 'max:60'],
            'amount_tendered' => ['required_if:method,cash', 'nullable', 'numeric', 'gte:amount'],
            'change_given' => ['required_if:method,cash', 'nullable', 'numeric', 'min:0'],
        ];
    }
}
