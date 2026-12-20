# Eats Teatique Cafe Shop System

A Laravel and React application for the Eats Teatique Cafe website and staff ordering desk. Customers browse the menu and announcements; staff enter counter orders and manage their progress from the admin site.

## Features

### Customer website (`/`)

- Homepage sections for the cafe story, menu, location, contact details, and announcements.
- Featured products, category browsing, and a full menu view.
- Product descriptions, images, variant prices, and add-on prices.
- Read-only menu: customers ask staff to place an order. There is no customer cart, checkout, QR code, or pickup-code flow.
- Published announcements with multiple images.

### Staff admin (`/admin`)

- Admin sign-in and a responsive navigation sidebar.
- Counter ordering with product search, a current-order basket, and customer name for the queue ticket.
- Active order queue with search and automatic refresh about every 10 seconds while the Orders page is open. Returning to the tab also refreshes the queue.
- Order details can be opened from the queue. Staff can accept pending orders and move eligible orders through preparation, ready, and completed, or cancel them where allowed.
- History page for completed and cancelled orders. Select an entry to open its own full-details dialog.
- Product, category, variant, discount, and announcement management.
- Optional signed Cloudinary uploads for product and announcement images.

### Inventory

- Inventory is a separate admin section for supplies grouped by purchase store. It does not link to menu products and counter orders do not deduct inventory.
- Track item records, stock-in/out/recounts, audit movements, low-stock shopping lists, estimated value, and CSV exports. Items are soft-deleted so their movement history remains.
- To add the inventory tables to the configured database, run `php artisan migrate`. To insert the starter stores and item names, run `php artisan db:seed --class=InventoryItemsSeeder`. The seeder does not reset stock or create movements for existing items.
- The names marked for client confirmation in the seed data come from unclear handwriting or uncertain store attribution.

Order progress is `pending` -> `validated` -> `preparing` -> `ready` -> `completed`. Orders may be cancelled from eligible states. The customer QR and pickup-code system has been removed.

## Technology

- **Backend:** PHP 8.2+, Laravel 12, Eloquent ORM, Laravel Sanctum.
- **Frontend:** React 19, Inertia React, Vite, Tailwind CSS.
- **Database:** MySQL-compatible database. The supplied menu seeder expects Laravel's MySQL driver.
- **Image hosting:** Cloudinary signed uploads (optional).

## Project map

| Location | Purpose |
|---|---|
| `routes/web.php` | Serves the customer homepage and `/admin` app shell. |
| `routes/api.php` | Public menu and announcement APIs, plus authenticated admin APIs. |
| `app/Http/Controllers/Api/` | Public content, admin authentication, order, catalog, and upload endpoints. |
| `app/Http/Requests/` | Validates incoming API data. |
| `app/Http/Resources/` | Shapes public menu and announcement responses. |
| `app/Services/OrderCreator.php` | Creates orders and calculates prices on the server. |
| `app/Models/` | Database models and relationships. |
| `app/Http/Middleware/` | Admin-active checks and request security middleware. |
| `database/migrations/` | Current database schema and schema updates. |
| `database/seeders/` | Optional starter menu data and first admin setup. |
| `resources/js/pages/Home.jsx` | Customer homepage composition. |
| `resources/js/components/PublicMenuSection.jsx` | Customer read-only catalog. |
| `resources/js/components/CounterOrdering.jsx` | Staff counter-order form and basket. |
| `resources/js/pages/Admin.jsx` | Admin login, order queue, history, and management screens. |
| `resources/js/lib/api.js` | Shared API client; uses same-origin `/api` unless `VITE_API_URL` is set. |
| `resources/views/` | Blade layouts that mount the React application and load built assets. |
| `resources/css/app.css` | Shared styles and animations. |
| `docs/api.md` | API routes and request examples. |
| `docs/project-structure.md` | Detailed source-folder reference. |

## Local development

### Requirements

- PHP 8.2 or newer, Composer, and the PHP extensions required by Laravel, including PDO MySQL.
- Node.js and npm.
- A new, empty MySQL-compatible development database for initial setup.

### First-time setup

This checkout does not include a root `.env.example`. Create a local `.env` yourself with the standard Laravel app settings, database connection, and any optional service settings. Keep `.env` private and out of version control.

1. Install dependencies:

   ```powershell
   composer install
   npm install
   ```

2. Configure your local database connection in `.env`, then generate the Laravel application key:

   ```powershell
   php artisan key:generate
   ```

3. For a **new, empty** database, run migrations and load the bundled starter menu:

   ```powershell
   php artisan migrate --seed
   ```

The menu seeder reads `docs/coffeeshop_seed_menu.sql`, checks the expected starter row counts, and invokes the admin seeder. To create the first admin during seeding, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in your environment first. Use a strong password; none is provided in this README. The bundled menu seeder is intended for an empty database and requires a MySQL-compatible connection.

For an existing database, apply only pending schema changes with `php artisan migrate`. The migration that removes the old QR/pickup-code system drops its related columns and scan log; back up data you need before applying it. Do not run the starter seeder against an existing database unless you intend to load its starter data.

### Run the app

In separate terminals from the project directory:

```powershell
php artisan serve
```

```powershell
npm run dev
```

Open `http://localhost:8000/` for the customer site and `http://localhost:8000/admin` for the staff admin site. The API defaults to same-origin `/api`.

To serve built frontend assets without the Vite development server, build them first:

```powershell
npm run build
```

The Blade layouts use Laravel Vite asset loading. A local `public/hot` file makes the app use the Vite development server; remove that file when you want to check the built-asset path.

## Render and TiDB notes

- Create a Render **Web Service** using the Docker runtime; the repository's `Dockerfile` builds Vite assets and runs Laravel with Apache. The companion `.dockerignore` keeps local `.env*`, storage data, database dumps, and developer certificate files out of the image build context.
- Add `APP_KEY`, `APP_URL` (your `https://<service>.onrender.com` address), and the TiDB connection values as Render environment variables. `APP_KEY` can be generated locally with `php artisan key:generate --show`; keep its output private.
- Use a **MySQL-compatible** TiDB instance. This project is not configured for TiDB's PostgreSQL-compatible mode.
- Configure the Render service with `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` from TiDB's connection panel. Keep passwords in Render's environment settings, never in this file or frontend variables.
- TiDB Starter requires TLS for public connections. The Docker image includes the system CA bundle at `/etc/ssl/certs/ca-certificates.crt`; set `MYSQL_ATTR_SSL_CA` to that path in Render. For local Windows development, use the path to a CA certificate file on that computer.
- Laravel trusts the forwarded headers from Render's proxy so HTTPS requests and generated asset URLs use the public secure scheme.
- Apply schema changes with `php artisan migrate --force` only when the command is configured to connect to TiDB. Running it locally with localhost settings changes only the local database. Migrations create the schema; use a deliberate data-only export/import if you also need to move selected records from a populated local database.
- The container does not run migrations or seed data automatically at startup. Build and deploy it first, then run migrations against TiDB before serving the app. Seed only if you intentionally want the bundled starter menu and configured first admin.

## Cloudinary image uploads (optional)

Set these server-side environment variable names to enable signed uploads:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CLOUDINARY_UPLOAD_PRESET` (optional for signed uploads)

Never put the API secret in frontend code or commit it. Admin uploads accept JPEG, PNG, and WebP files up to 5 MB. The upload endpoint requires an active admin token and only accepts HTTPS Cloudinary image URLs.

## Security notes

- Admin APIs require an active Sanctum bearer token; issued tokens expire after eight hours.
- Login and admin actions use rate limits.
- Order creation and totals are handled by the authenticated server; prices are calculated from the current product variants and add-ons.
- Keep customer names, phone numbers, order notes, database credentials, and service keys private.

## Manual verification checklist

- [ ] Customer site shows featured products, categories, full menu, prices, and published announcements.
- [ ] Customer menu has no cart or checkout controls.
- [ ] Staff can sign in and add products, variants, and add-ons to a counter order.
- [ ] A submitted order appears as pending with its customer name, item details, and server-calculated total.
- [ ] Staff can accept an order, move it through allowed statuses, and cancel it when allowed.
- [ ] Queue refreshes automatically while the Orders page is open; History shows completed and cancelled orders with clickable details.
- [ ] Catalog and announcement management works, including image uploads when Cloudinary is configured.
- [ ] Customer and admin layouts remain usable on phone, tablet, and desktop sizes.

## More documentation

- [API routes and examples](docs/api.md)
- [Project source structure](docs/project-structure.md)
