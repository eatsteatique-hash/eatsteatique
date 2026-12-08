<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CloudinaryUploadController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'image' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'kind' => ['required', Rule::in(['products', 'announcements'])],
        ]);
        $settings = config('services.cloudinary');

        if (blank($settings['cloud_name']) || blank($settings['api_key']) || blank($settings['api_secret'])) {
            return response()->json(['message' => 'Cloudinary uploads are not configured on the server.'], 503);
        }

        $timestamp = now()->timestamp;
        $folder = 'coffee-shop/'.$validated['kind'];
        $signedParameters = [
            'folder' => $folder,
            'timestamp' => $timestamp,
        ];
        if (filled($settings['upload_preset'])) {
            $signedParameters['upload_preset'] = $settings['upload_preset'];
        }
        ksort($signedParameters);
        $signatureBase = collect($signedParameters)
            ->map(fn ($value, $key) => $key.'='.$value)
            ->implode('&');
        $signature = sha1($signatureBase.$settings['api_secret']);

        try {
            $file = $validated['image'];
            $response = Http::timeout(30)
                ->asMultipart()
                ->attach('file', file_get_contents($file->getRealPath()), 'upload.'.$file->extension())
                ->post('https://api.cloudinary.com/v1_1/'.rawurlencode($settings['cloud_name']).'/image/upload', [
                    ...$signedParameters,
                    'api_key' => $settings['api_key'],
                    'signature' => $signature,
                ]);
        } catch (\Throwable $exception) {
            Log::warning('Cloudinary image upload failed to connect.', ['exception' => $exception::class]);

            return response()->json(['message' => 'The server could not reach Cloudinary. Check the server network connection and Cloudinary cloud name.'], 502);
        }

        if (! $response->successful()) {
            $status = $response->status();
            $providerMessage = $response->json('error.message') ?: $response->header('X-Cld-Error');
            $providerMessage = is_string($providerMessage)
                ? trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $providerMessage))
                : '';
            $providerMessage = mb_substr($providerMessage, 0, 300);
            Log::warning('Cloudinary rejected an image upload.', [
                'status' => $status,
                'cloudinary_error' => $providerMessage ?: null,
            ]);
            $message = match ($status) {
                401 => 'Cloudinary rejected the upload signature. Verify the API key and API secret belong to the configured cloud, then refresh Laravel configuration. Signed uploads do not require an upload preset.',
                403 => 'Cloudinary denied the upload. Check the client account restrictions, API key permissions, and any configured upload preset.',
                400 => 'Cloudinary rejected the upload parameters. Check the cloud name and account upload settings.',
                413 => 'The image is too large for Cloudinary to process.',
                default => 'Cloudinary could not accept this image (HTTP '.$status.'). Check the Cloudinary account settings.',
            };
            if ($providerMessage !== '') {
                $message .= ' Cloudinary details: '.$providerMessage;
            }

            return response()->json(['message' => $message], 502);
        }

        $secureUrl = $response->json('secure_url');
        if (! is_string($secureUrl) || parse_url($secureUrl, PHP_URL_SCHEME) !== 'https' || strtolower((string) parse_url($secureUrl, PHP_URL_HOST)) !== 'res.cloudinary.com') {
            Log::warning('Cloudinary returned an unexpected image URL.');

            return response()->json(['message' => 'The image service returned an invalid image URL.'], 502);
        }

        return response()->json(['image_url' => $secureUrl]);
    }
}
