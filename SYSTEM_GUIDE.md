# Eats Teatique Cafe Shop System

This guide describes the customer ordering site, the admin order desk, the Laravel API, and how to run and check the system locally. It contains no credentials or private environment values.

## What the system does

Customers can browse the menu, choose product variants and add-ons, add items to a basket, and place a takeout or dine-in order. Checkout returns an order ticket with a six-digit pickup code and a QR code. Customers can reopen active tickets and follow their order status.

Administrators can sign in, see and refresh the active queue, find orders by QR code, pickup code, or order number, review full order details, validate orders, update their progress, and cancel eligible orders. The History page contains completed and cancelled orders. Admins can also manage products, categories, variants, announcements, discounts, and product or announcement images.

## Technology

- **Backend:** PHP 8.2+, Laravel 12, Eloquent ORM, Laravel Sanctum bearer tokens.
- **Frontend:** React 19, Inertia React, Vite, Tailwind CSS.
- **Database:** MySQL or MariaDB for the supplied menu seeder.
- **Image hosting:** Cloudinary signed image uploads (optional until configured).
- **QR display:** React QR code component; the QR contains the private order lookup token.

## Main user flows

### Customer

1. The homepage loads active categories, available products and variants, and published announcements.
2. The customer selects products, sizes, temperatures, and available add-ons, then reviews the basket.
3. Checkout collects the customer name, optional phone, pickup type, and optional notes. Prices are calculated and validated on the server.
4. The system creates a pending order and returns an order number, six-digit pickup code, QR token, expiry time, item details, and totals.
5. The browser keeps active order tokens locally so the customer can return to active tickets on that browser. Order status refreshes about every **10 seconds** while active tickets are open and the tab is visible.

The six-digit pickup code is for staff lookup. The QR token is the credential used for public order lookup and should not be shared publicly.

### Administrator

1. Sign in at `/admin`. The API returns a Sanctum bearer token that expires after eight hours.
2. The active order queue refreshes about every **10 seconds** while the Orders page is open. Returning to the tab refreshes it immediately.
3. Open an order to review its full details. Staff can also scan its QR or enter the pickup code or order number.
4. Validate a pending order, move it through preparation and ready, then mark it completed. Eligible orders can be cancelled.
5. Completed and cancelled orders are available in History. Product, category, and announcement changes are managed in their own admin pages.

Order progress is `pending` → `validated` → `preparing` → `ready` → `completed`. Orders may be cancelled when allowed by the current state. A pending order's QR/pickup code can expire without deleting the order record; expired orders remain available for staff review.

## Architecture map

| Location | Responsibility |
|---|---|
| `routes/web.php` | Serves the customer homepage and `/admin` shell. |
| `routes/api.php` | Defines public menu, announcement, checkout, and authenticated admin endpoints. |
| `app/Http/Controllers/Api/` | Implements public ordering, admin authentication, order operations, content management, and image uploads. |
| `app/Http/Requests/` | Validates API input. |
| `app/Http/Resources/` | Shapes menu, announcement, and customer order responses. |
| `app/Models/` | Defines the database models and relationships. |
| `app/Http/Middleware/` | Applies admin access checks and shared security headers. |
| `routes/console.php` | Defines the order expiry command and five-minute schedule. |
| `database/migrations/` | Defines the database schema. |
| `database/seeders/` | Loads the supplied menu seed and can create/update the configured admin account. |
| `resources/js/pages/Home.jsx` | Customer homepage composition. |
| `resources/js/components/MenuSection.jsx` | Product menu, basket, checkout, order tickets, and customer status display. |
| `resources/js/pages/Admin.jsx` | Admin sign-in, queue, history, and management interface. |
| `resources/js/pages/Home/` | Customer homepage sections, including announcements. |
| `resources/js/lib/api.js` | Shared frontend API helper; defaults to same-origin `/api`. |
| `resources/views/` | Blade entry layouts used to load the React application. |
| `resources/css/app.css` | Shared Tailwind utilities and animations. |
| `docs/api.md` | API routes and request/response examples. |
| `docs/project-structure.md` | More detailed source folder map. |
| `tests/Feature/` | API and admin content feature checks. |

## Local setup

### Requirements

- PHP 8.2 or newer and Composer.
- Node.js and npm.
- MySQL or MariaDB for the supplied menu seed data.

### Prepare a new local database

1. Create a **new, empty** development database. Do not point setup or seed commands at a database containing data you need.
2. This checkout does not include an `.env.example` template. Keep your existing private `.env`; on a fresh clone, create a local `.env` with the required Laravel, database, and admin settings. Never commit it.
3. Set the local database connection values and the required admin account values in `.env`. Set `APP_TIMEZONE=Asia/Manila` and `DB_TIMEZONE=+08:00` if those match your deployment location.
4. Install backend and frontend dependencies and create the Laravel application key:

   ```powershell
   composer install
   npm install
   php artisan key:generate
   ```

5. For a new, empty database, apply migrations and seed the supplied menu:

   ```powershell
   php artisan migrate --seed
   ```

The menu seeder uses `docs/coffeeshop_seed_menu.sql` and requires MySQL/MariaDB. The admin seeder creates or updates an admin only when `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` are configured. No admin account is included in this guide.

### Run locally

Use separate terminals from the project directory:

```powershell
php artisan serve
```

```powershell
npm run dev
```

Open `/` for the customer site and `/admin` for the admin site. The frontend API helper uses `/api` by default, so the UI and API can share the same origin.

For serving built assets without the Vite development server, build the frontend first:

```powershell
npm run build
```

### Cloudinary image uploads (optional)

The server-side upload endpoint expects these `.env` variable names:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_UPLOAD_PRESET` (optional for the signed upload implementation)

Keep the API secret only in the server environment. The admin accepts JPEG, PNG, or WebP images up to 5 MB. Upload requests require admin authentication; returned image URLs must use HTTPS on `res.cloudinary.com`.

## Order expiry

The default QR expiry is 120 minutes (`QR_EXPIRY_MINUTES`). The `orders:expire` command marks pending orders with expired QR codes as expired, and Laravel schedules it every five minutes. In local development, run the scheduler in another terminal if you want scheduled expiry to run:

```powershell
php artisan schedule:work
```

## Security and privacy notes

- Admin endpoints require an active admin bearer token; tokens expire after eight hours.
- Login, checkout, public order lookup, and admin actions have rate limits.
- The API calculates order prices from the current product variants and add-ons; it does not trust client-supplied prices.
- Public order lookup requires the high-entropy QR token. The six-digit pickup code is intended for authenticated staff lookup, not public access.
- Cloudinary signing uses the server-side API secret. Never put it in frontend code or commit `.env`.
- Keep customer names, phone numbers, order notes, database credentials, and QR tokens private.

## Final testing checklist

- [ ] Customer site opens and menu categories, products, prices, and images load.
- [ ] Product variant and add-on selection updates the basket totals correctly.
- [ ] Checkout creates one order with the correct customer details, items, total, pickup code, and QR ticket.
- [ ] The admin queue shows a new order without a manual refresh after the next poll interval.
- [ ] Admin lookup works by QR, six-digit pickup code, and order number.
- [ ] Admin can validate an eligible order, move it to preparing and ready, then complete or cancel it as allowed.
- [ ] The customer ticket shows pending in yellow, preparing in orange, and ready in green, and picks up admin status changes within the polling interval.
- [ ] Expired QR/pickup codes are identified while the admin can still review the order.
- [ ] History opens full details for completed and cancelled orders.
- [ ] Product/category and announcement create, edit, publish, hide, and delete actions work as intended.
- [ ] Layouts remain usable at phone, tablet, and desktop widths; dialogs can scroll on short screens.
- [ ] If Cloudinary is enabled, try both a valid image upload and a rejected file type/oversized image.

## More documentation

- [API routes and examples](docs/api.md)
- [Project source structure](docs/project-structure.md)

