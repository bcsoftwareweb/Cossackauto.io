# Legacy backend

The live site is the React app in `frontend/`. It connects to Supabase with the anon key and the policies in `schema.sql`. It does not use this Express backend. See the repository README for accounts, the dashboard, bookings, and invoices.

Do not add a Supabase service-role key to the frontend. If a trusted server is introduced later, keep service-role credentials on that server only.
