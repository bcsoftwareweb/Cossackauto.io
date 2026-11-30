# Cossack Auto Solutions

React and Vite website for Cossack Auto Solutions. The browser talks to Supabase with the anon key. Row-level security decides who can read and write each table. GitHub Pages publishes the `main` branch.

The live site does not use `backend/`. That folder is an old Express server. `ghpages-clean/` is an old export and is not what Pages deploys.

## Setup

1. In the Supabase Dashboard, open **SQL Editor**, paste `schema.sql`, and run it. The script is safe to run again. It creates profiles, the website tables, reservations, reviews, the customer garage, invoices, storage buckets, and the row-level security policies.
2. Copy `frontend/.env.example` to `frontend/.env.local`:

   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   VITE_FORMSPREE_FORM_ID=your-formspree-form-id
   ```

3. Start the site:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

Never put a Supabase `service_role` key in frontend code or in a `VITE_` variable. The anon key is public. The policies in `schema.sql` are what keep reservation records, photos, invoices, and customer garages private.

GitHub Pages reads `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_FORMSPREE_FORM_ID` from the repository's Actions variables. Formspree is only the shop's email copy of a new booking. The booking is still saved and shown in the admin dashboard when that variable is empty.

## Accounts

**Account** in the navbar is the only sign-up form. Every new profile is a `customer`. A signed-in person can change their name and password. They cannot change their own role.

Promote a verified account to admin in the SQL Editor:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id
  from auth.users
  where email = lower('admin@example.com')
);
```

After that, the navbar shows **Dashboard** for that person. Dashboard is the shop tools. Account for an admin is settings: name, email, password, and sign out. It does not open the customer garage.

## Visitors, customers, and the shop

A visitor can read the public pages, request an appointment without an account, and submit a review. Reviews stay hidden until an admin approves them.

A signed-in customer can book, and that vehicle is saved in **Garage**. They do not add cars by hand. When the shop writes an invoice for their email or for that booking, it appears under **Invoices** and on the matching car. They can print or save it.

The shop writes every invoice. On **Invoices**, he picks a customer or an appointment and the form fills from that booking. He enters the total and payment details. **Send** saves the receipt on that customer's account and opens his own mail addressed to their email, with the receipt already written. Nothing is sent until he sends that message. Guests still get the receipt that way. **Save** keeps the receipt without opening mail. There is no automatic email service.

## Admin dashboard

Dashboard is the shop work:

- **Customer updates** are notes for signed-in customers.
- **Review approvals** publishes or hides a submitted review.
- **Reservations** lists every booking, including guests. A receipt can be started from a request.
- **Invoices** is the receipt form and the saved receipts.
- **Customers** lists account names, emails, and signup dates through an admin-only database function.
- **Garages** shows vehicles saved from signed-in bookings.

## Content Management

An admin opens **Account**, then **Content Management** in Settings.

- **Website** edits each page as blocks: headline, text, photo, and button. Shop details on that screen are the header button, phone, text number, email, address, hours, and footer description. Services can be added, reordered, or removed, and each one can show its own price.
- **Look** sets the color scheme, type, and corners for the whole site, plus the logo and site name.
- **Pages** is the menu. Each page can be shown, hidden, and reordered there. The page name is the menu link. Custom pages can be added or removed. Their words are edited under Website. Deleting a custom page also removes its sections and its menu link.

Published pages, sections, and menu links are public. Reservation rows and photos are not. Invoice rows are visible to an admin, to the account the invoice was saved on, and to a signed-in user whose email matches the invoice. Customer garage rows belong to that account. The admin can read them.

The booking form fields, the review form, and the receipt layout are part of the app. The shop edits the words, photos, service prices, buttons, menu, and contact details from Content Management in Settings.

## Reservations and reviews

Reservation photos are limited to 10 MB and common image types. They are stored in the private `reservation-photos` bucket.

To approve a review by hand:

```sql
update public.reviews
set is_published = true
where id = 'review-uuid';
```

## Build

```powershell
cd frontend
npm run build
```

The built site is served under `/Cossackauto.io/` and uses hash routes, for example `/#/reservation` and `/#/admin`.
