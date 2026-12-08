# Eats Teatique API

All endpoints use the `/api` prefix and JSON. Validation errors return `422` with an `errors` object. Admin routes other than login require an active Sanctum bearer token.

## Public routes

| Method | Path | Description |
|---|---|---|
| GET | `/menu` | Featured/read-only customer menu, descriptions, variant and add-on prices, and options. Ordering controls are not returned. |
| GET | `/announcements` | Published announcements inside their visibility window. |

The customer website is a read-only catalog. Staff enter customer requests through the admin counter ordering screen.

## Admin routes

Login: `POST /admin/auth/login` with `email` and `password`. The response includes a Sanctum token that expires after eight hours. `POST /admin/auth/logout` deletes that token; `GET /admin/auth/me` returns the active admin.

| Method | Path | Description |
|---|---|---|
| GET | `/admin/counter-menu` | Available staff menu with variant IDs, prices, and add-ons. |
| POST | `/admin/counter-orders` | Create a staff-entered order using server-side prices. Orders enter the queue as pending. |
| GET | `/admin/orders` | Paginated order summaries; supports `status`, `date`, `search`, `history`, and `all` filters. |
| GET | `/admin/orders/{id}` | Full order details. |
| POST | `/admin/orders/{id}/validate` | Accept a pending order for preparation. |
| PATCH | `/admin/orders/{id}/status` | Set an allowed next status: `preparing`, `ready`, `completed`, or `cancelled`. |
| POST | `/admin/orders/{id}/discount` | Apply `{ "discount_id": 1 }` or remove with `{ "discount_id": null }`. |
| POST | `/admin/orders/{id}/payments` | Record payment, for example `{ "method": "cash", "amount": 208, "amount_tendered": 250, "change_given": 42 }`. |
| GET/POST | `/admin/announcements` | List and create announcements. |
| PATCH/DELETE | `/admin/announcements/{id}` | Update or delete an announcement. |
| POST | `/admin/announcements/{id}/publish` | Publish an announcement. |
| POST | `/admin/announcements/{id}/unpublish` | Unpublish an announcement. |
| GET/POST | `/admin/categories` | List or create categories. |
| PATCH | `/admin/categories/{id}` | Update category details and availability. |
| GET/POST | `/admin/products` | List or create products. |
| PATCH/DELETE | `/admin/products/{id}` | Update or delete a product. |
| POST | `/admin/products/{id}/variants` | Create a size/temperature variant. |
| PATCH | `/admin/variants/{id}` | Update variant details, availability, or price. |
| GET | `/admin/discounts` | List active discounts. |

Counter order request example:

```json
{
  "customer_name": "Ava Santos",
  "order_type": "dine_in",
  "items": [{ "variant_id": 12, "quantity": 2, "addons": [{ "addon_id": 2, "quantity": 2 }] }]
}
```

Counter orders start as `pending`. Staff accept an order from its details, then move it through preparation, ready, and completed. Completed and cancelled requests appear in History. No QR ticket or pickup code is used.
