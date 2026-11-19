# Eats Teatique API

All routes use `/api`, accept and return JSON, and use Laravel validation errors (`422` with an `errors` object). Public order lookup is by QR token only. Admin routes except login require `Authorization: Bearer <token>`.

## Public routes

| Method | Path | Description |
|---|---|---|
| GET | `/menu` | Active categories, available products/variants, and category add-ons |
| GET | `/announcements` | Published announcements inside their visibility window |
| POST | `/orders` | Guest checkout; 10 requests/minute/IP |
| GET | `/orders/{qr_token}` | Customer order and status; 60 requests/minute/IP |
| PATCH | `/orders/{qr_token}/cancel` | Cancel a pending order |

### Create an order

```http
POST /api/orders
Content-Type: application/json
```

```json
{
  "customer_name": "Ava Santos",
  "customer_phone": "09171234567",
  "order_type": "takeout",
  "notes": "Pickup at the counter",
  "items": [{ "variant_id": 12, "quantity": 2, "notes": "less sugar", "addons": [{ "addon_id": 2, "quantity": 1 }] }]
}
```

Returns `201` with `data.order_number`, `data.pickup_code` (six digits), `data.qr_token`, `data.qr_expires_at`, status, copied line/add-on prices and totals. The QR value remains the unguessable `qr_token` string alone; the pickup code is a human-readable reference, not a public lookup credential. The API ignores client-sent prices.

Example response shape:

```json
{
  "data": {
    "order_number": "20261019-0001",
    "pickup_code": "438271",
    "qr_token": "<64-character-random-token>",
    "qr_expires_at": "2026-10-19T14:00:00.000000Z",
    "status": "pending",
    "order_type": "takeout",
    "customer_name": "Ava Santos",
    "items": [{ "product_name": "Cafe Latte", "size_label": "Medium", "temperature": "iced", "quantity": 2, "unit_price": "89.00", "line_total": "208.00", "addons": [{ "addon_name": "Extra Shot", "price": "30.00", "quantity": 1 }] }],
    "subtotal": "208.00",
    "discount_amount": "0.00",
    "total": "208.00",
    "created_at": "2026-10-19T12:00:00.000000Z"
  }
}
```

## Admin routes

Login: `POST /admin/auth/login` with `email` and `password`. The response includes a Sanctum `token` and its expiry (8 hours). `POST /admin/auth/logout` deletes that token; `GET /admin/auth/me` returns the active admin.

```json
{ "token": "<bearer-token>", "expires_at": "2026-10-19T20:00:00+08:00", "admin": { "name": "Cafe Admin", "email": "admin@example.com" } }
```

| Method | Path | Description |
|---|---|---|
| POST | `/admin/orders/scan` | `{ "token": "<QR token>" }`; logs scan result and returns `valid`, `already_validated`, `expired`, `cancelled`, or `not_found` |
| POST | `/admin/orders/{id}/validate` | Atomic one-time validation; repeat/expired/cancelled attempts return `409` |
| GET | `/admin/orders` | Paginated order summaries; supports `status`, `date`, and `search` filters |
| GET | `/admin/orders/{id}` | Full order detail |
| PATCH | `/admin/orders/{id}/status` | `{ "status": "preparing|ready|completed|cancelled" }` |
| POST | `/admin/orders/{id}/discount` | `{ "discount_id": 1 }` or `{ "discount_id": null }` |
| POST | `/admin/orders/{id}/payments` | `{ "method": "cash", "amount": 208, "amount_tendered": 250, "change_given": 42 }` |
| GET/POST | `/admin/announcements` | List and create announcements |
| PATCH/DELETE | `/admin/announcements/{id}` | Update/delete announcement |
| POST | `/admin/announcements/{id}/publish` | Publish announcement |
| POST | `/admin/announcements/{id}/unpublish` | Unpublish announcement |
| GET/POST | `/admin/categories` | List/create categories |
| PATCH | `/admin/categories/{id}` | Update category details and availability |
| POST | `/admin/products` | Create product |
| PATCH | `/admin/products/{id}` | Update product details and availability |
| POST | `/admin/products/{id}/variants` | Create size/temperature variant |
| PATCH | `/admin/variants/{id}` | Update details, availability, or price |
| GET | `/admin/products` | Products with category and variant details for the admin UI |
| GET | `/admin/discounts` | Active discounts for counter checkout |

Manual admin lookup accepts the six-digit pickup code or order number through `GET /admin/orders?search=...`; the QR scan endpoint itself accepts only the QR token. Full customer and item details require an authenticated admin lookup or QR scan.

## Expiry

`php artisan orders:expire` marks pending orders with past `qr_expires_at` as expired. The Laravel scheduler runs this every five minutes; keep `php artisan schedule:work` running in development or configure the system scheduler in production.
