# Supabase database

This folder contains the initial PostgreSQL schema and explicitly labeled demo catalog records.

## Apply

1. Verify the Supabase project URL in the Supabase dashboard.
2. Run `migrations/202611280001_initial_schema.sql` in the SQL editor, or install the Supabase CLI and apply the migration through the CLI.
3. Optionally run `seed_demo.sql` to add clearly marked sample products, unpublished sample articles, disabled test coupons, and default store settings.
4. Configure the backend environment with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Keep the service-role key server-side; never place it in a `VITE_*` variable or commit it.

The demo seed intentionally creates no users, orders, contact messages, or other personal data. Example products are marked `is_demo=true`, and their descriptions warn that commercial details must be verified.

The application still uses Mongoose in its existing backend code. Applying this schema alone does not migrate the running application; the API data-access layer must also be switched before Supabase can serve live traffic.
