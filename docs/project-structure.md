# Project structure

This project follows Laravel's standard folder layout. Application code stays in its framework locations so routes, namespaces, migrations, and asset builds continue to work without configuration changes.

## Backend

- `app/Http/Controllers/` handles web pages and API requests. API controllers are in `Api/`.
- `app/Http/Requests/` contains request validation rules.
- `app/Http/Resources/` shapes API responses.
- `app/Http/Middleware/` contains request filters and shared request setup.
- `app/Models/` contains Eloquent models and relationships.
- `app/Rules/` contains reusable validation rules.
- `app/Providers/` contains application service provider setup.
- `routes/` defines web, API, and console routes.
- `database/migrations/`, `database/seeders/`, and `database/factories/` define and populate the database.
- `config/` contains Laravel and application configuration.
- `bootstrap/` contains framework startup configuration.

## Frontend

- `resources/js/app.jsx` is the frontend entry point.
- `resources/js/pages/` contains page-level React components. Home page sections are grouped under `Home/`.
- `resources/js/components/` contains shared interface components.
- `resources/js/layouts/` contains shared page layouts.
- `resources/js/lib/` contains frontend helpers, including API access.
- `resources/css/` contains application styles.
- `resources/views/` contains Blade templates used by Laravel and Inertia.
- `public/` contains static assets served directly by the web server.

## Supporting files

- `docs/` contains API notes and database reference SQL.
- `tests/Feature/` contains feature-level checks; `tests/Unit/` contains unit checks.
- `storage/` contains runtime files and logs.

For route examples and local setup, see [README.md](../README.md) and [api.md](api.md).
