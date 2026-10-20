<?php

return [
    'allowed_hosts' => array_values(array_filter(array_map(
        static fn (string $host): string => strtolower(trim($host)),
        explode(',', (string) env('ALLOWED_IMAGE_HOSTS', 'res.cloudinary.com')),
    ))),
];
