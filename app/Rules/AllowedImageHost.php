<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class AllowedImageHost implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($value === null || $value === '') {
            return;
        }

        $hosts = config('images.allowed_hosts', []);
        $host = strtolower((string) parse_url((string) $value, PHP_URL_HOST));
        $scheme = strtolower((string) parse_url((string) $value, PHP_URL_SCHEME));

        if ($scheme !== 'https' || ! in_array($host, $hosts, true)) {
            $fail('The :attribute must use HTTPS and a host from the allowed list: '.implode(', ', $hosts).'.');
        }
    }
}
