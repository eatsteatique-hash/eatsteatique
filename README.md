# Eats Teatique Cafe Shop System

This guide describes the customer menu, staff counter ordering, the admin order desk, and the Laravel API. It contains no credentials or private environment values.

## What the system does

Customers can browse featured products, product descriptions, available options, and prices. They do not place orders on the website; staff enter orders in the authenticated admin site.

Staff can sign in, create counter orders, and send them to the pending queue. A cook can open each order, review its customer and item details, accept it, and move it through preparation. Staff can review History and manage products, categories, variants, announcements, discounts, and images.

## Technology

- **Backend:** PHP 8.2+, Laravel 12, Eloquent ORM, Laravel Sanctum bearer tokens.
- **Frontend:** React 19, Inertia React, Vite, Tailwind CSS.
- **Database:** MySQL or MariaDB for the supplied menu seeder.
- **Image hosting:** Cloudinary signed image uploads (optional until configured).

## Main user flows

### Customer menu

1. The homepage loads active categories, available products and options, product descriptions, and published announcements.
2. Customers can view product details, variant prices, and add-on prices, then tell staff what they would like. Ordering controls are available only in the staff admin site.

### Administrator

1. Sign in at `/admin`. The API returns a Sanctum bearer token that expires after eight hours.
2. Open **Counter ordering**, add the products and options the customer requests, and enter the name to call.
3. Counter orders enter the active queue as pending and do not expire while waiting. A cook opens the order, reviews its details, accepts it, then starts preparation.
4. The active order queue refreshes about every **10 seconds** while the Orders page is open. Returning to the tab refreshes it immediately.

Order progress is `pending` → `validated` → `preparing` → `ready` → `completed`. Orders may be cancelled when allowed by the current state.

## Architecture map

| Location | Responsibility |
|---|---|
| `routes/web.php` | Serves the customer homepage and `/admin` shell. |
| `routes/api.php` | Defines the read-only public menu and announcements, and authenticated admin endpoints. |
| `app/Http/Controllers/Api/` | Implements public menu and announcement responses, admin authentication, order operations, content management, and image uploads. |
| `app/Services/OrderCreator.php` | Creates orders with server-side pricing and shared order-number generation. |
| `app/Http/Requests/` | Validates API input. |
| `app/Http/Resources/` | Shapes menu and announcement responses. |
| `app/Models/` | Defines the database models and relationships. |
| `app/Http/Middleware/` | Applies admin access checks and shared security headers. |
| `routes/console.php` | Defines application console commands. |
| `database/migrations/` | Defines the database schema. |
| `database/seeders/` | Loads the supplied menu seed and can create/update the configured admin account. |
| `resources/js/pages/Home.jsx` | Customer homepage composition. |
| `resources/js/components/PublicMenuSection.jsx` | Customer-facing product catalog with descriptions and prices, without cart controls. |
| `resources/js/components/CounterOrdering.jsx` | Staff counter order entry, basket, options, and checkout form. |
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

For an existing installation, apply pending schema updates with `php artisan migrate`. This update removes QR/pickup-code columns and scan logs, and previously issued customer tickets will stop working. Do not run `--seed` for this update.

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

## Security and privacy notes

- Admin endpoints require an active admin bearer token; tokens expire after eight hours.
- Login and admin actions have rate limits. Order creation is available only to authenticated staff.
- The API calculates order prices from the current product variants and add-ons; it does not trust client-supplied prices.
- Cloudinary signing uses the server-side API secret. Never put it in frontend code or commit `.env`.
- Keep customer names, phone numbers, order notes, and database credentials private.

## Final testing checklist

- [ ] Customer site opens and menu categories, descriptions, options, and images load without showing prices or cart controls.
- [ ] Staff can add products, sizes, temperatures, and add-ons in **Counter ordering** and see the correct basket total.
- [ ] Submitting a counter order creates a pending queue entry with the customer name, items, and server-calculated total.
- [ ] A cook can open the counter order, accept it, and move it to preparation.
- [ ] The admin queue shows a new order without a manual refresh after the next poll interval.
- [ ] Admin can validate an eligible order, move it to preparing and ready, then complete or cancel it as allowed.
- [ ] History opens full details for completed and cancelled orders.
- [ ] Product/category and announcement create, edit, publish, hide, and delete actions work as intended.
- [ ] Layouts remain usable at phone, tablet, and desktop widths; dialogs can scroll on short screens.
- [ ] If Cloudinary is enabled, try both a valid image upload and a rejected file type/oversized image.

## More documentation

- [API routes and examples](docs/api.md)
- [Project source structure](docs/project-structure.md)

