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

## Inventory API

All inventory endpoints are under `/api/admin/inventory` and require an active admin Sanctum bearer token. Inventory is independent of menu products; order placement never changes inventory stock. JSON resources use a `data` envelope. Validation failures return `422` with field errors.

### Dashboard and stores

| Method | Path | Description |
|---|---|---|
| GET | `/dashboard?month=2026-12&week_start=2026-12-14&item_id=12` | Counts, estimated value and missing-cost count, store summary, shopping list, 10 movements in the selected month, and daily chart data for the selected 7-day week. `month` is optional (`YYYY-MM`, defaults to the current month) and filters recent activity/calendar weeks; `week_start` is an optional `YYYY-MM-DD` date (defaults to this week's Monday); `item_id` is optional. Without an item filter, chart values count movements across items so incompatible units are never added together. With an item filter, chart values are quantities in that item's unit. |
| GET | `/stores` | Stores ordered by sort order and name, with active item counts. |
| POST | `/stores` | Create a store. Body: `{ "name": "North Link", "notes": null, "sort_order": 1 }`. Names are trimmed and case-insensitively unique. |
| PATCH | `/stores/{id}` | Update `name`, `notes`, `sort_order`, or `is_active`. Setting `is_active` to false deactivates a store. |
| DELETE | `/stores/{id}` | Physically deletes an empty store. Returns `422` if any item exists, including a soft-deleted item. |

Example store response:

```json
{
  "data": {
    "id": 1,
    "name": "North Link",
    "notes": null,
    "sort_order": 1,
    "is_active": true,
    "item_count": 1
  }
}
```

### Items and stock

| Method | Path | Description |
|---|---|---|
| GET | `/items` | Paginated items. Filters: `store_id`, `status=ok\|low\|out`, `search`, `deleted=1`; sorting: `sort=name\|stock`, `direction=asc\|desc`; pagination: `page`, `per_page` (max 100). |
| POST | `/items` | Create an item. Body: `{ "store_id": 1, "name": "Coffee beans", "unit": "kg", "starting_stock": "2.50", "reorder_level": "1.00", "unit_cost": "450.00", "notes": null }`. If starting stock is above zero, the endpoint creates an `initial` movement in the same transaction. |
| GET | `/items/{id}` | One item, store, calculated status, and latest 20 movements. |
| PATCH | `/items/{id}` | Update `store_id`, `name`, `unit`, `reorder_level`, `unit_cost`, `notes`, or `is_active`. It does not accept a stock field. |
| DELETE | `/items/{id}` | Soft-deletes the item; movement history stays. |
| POST | `/items/{id}/restore` | Restore a soft-deleted item. |
| POST | `/items/{id}/stock-in` | Body: `{ "quantity": "5.00", "reason": "purchase", "unit_cost": "450.00", "note": "Optional note" }`. Reasons: `purchase`, `other`. A supplied cost also becomes the item's latest unit cost. |
| POST | `/items/{id}/stock-out` | Body: `{ "quantity": "1.25", "reason": "used", "note": null }`. Reasons: `used`, `waste`, `expired`, `other`. Rejects an amount greater than available stock. |
| POST | `/items/{id}/adjust` | Body: `{ "actual_stock": "3.00", "note": "Physical recount" }`. Creates a signed `adjustment` movement with reason `correction`; the note is required. |
| GET | `/items/export` | Downloads the filtered item list as CSV. Supports the same item filters and sort settings. Spreadsheet formula-leading text is escaped. |
| GET | `/movements` | Paginated newest-first history. Filters: `item_id`, `store_id`, `type`, `date_from`, `date_to`, `page`, `per_page`. Includes item/store/admin names. |

Status is calculated from stock: `out` when stock is zero; `low` when stock is above zero and at or below a positive reorder level; otherwise `ok`. A zero reorder level does not mark positive stock as low.

Stock changes are made through a database transaction that locks the item row. Movement `quantity` is signed (outflows and downward adjustments are negative), and `stock_after` records the resulting balance. Item edits do not accept `current_stock`.

Example stock-in response:

```json
{
  "data": {
    "id": 12,
    "item_id": 3,
    "item_name": "Coffee beans",
    "store_name": "North Link",
    "admin_name": "Admin",
    "type": "stock_in",
    "quantity": "5.00",
    "stock_after": "7.50",
    "reason": "purchase",
    "unit_cost": "450.00"
  },
  "item": {
    "id": 3,
    "current_stock": "7.50",
    "status": "ok"
  },
  "message": "Stock added."
}
```

Dashboard response fields are `summary`, `stores`, `shopping_list`, `recent_activity`, `activity`, `activity_month`, `activity_week_start`, `activity_mode`, `activity_unit`, and `chart_items`. The estimated stock value excludes items without a unit cost and includes their count so the estimate is clear. Shopping list `short_by` is never negative. Chart data always covers seven days from `week_start`; the admin dashboard uses a horizontally scrollable week selector, while the month picker changes the weeks shown and filters recent activity. Movement history accepts `date_from` and `date_to`; the admin calendar-month filter fills both dates for that month.
