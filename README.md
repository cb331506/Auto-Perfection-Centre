# Auto Perfection Centre website

Public site (`index.html`), owner sign-in and booking list (`owner.html`), two server functions (`api/`), and the database schema (`supabase/schema.sql`).

- **Customers** use the booking form and the assistant. They need no account.
- **The owner** signs in at `/owner` with email and password. Only people on the `staff` list see bookings.

Nothing in this project has been deployed or tested against live accounts. Follow the steps below in order.

---

## 1. Supabase (database and owner login)

1. Go to https://supabase.com, sign up, and click **New project**. Pick a region close to Ghana, such as Europe or Africa if available. Save the database password somewhere safe.
2. Open **SQL Editor > New query**, paste the whole of `supabase/schema.sql`, and click **Run**.
3. In the same file, the last line is commented out. Copy it, replace the email with the owner's real address in lower case, and run it:
   ```sql
   insert into public.staff (email) values ('owner@example.com');
   ```
4. Open **Authentication > Users > Invite user** (or **Add user**) and enter the owner's email. They get an email to set their password. Only invited people can sign in. Turn off public sign-ups under **Authentication > Sign In / Providers** (disable "Allow new users to sign up").
5. Copy two values from **Project Settings > API**:
   - **Project URL** (looks like `https://abcd1234.supabase.co`)
   - **anon public key** (for `owner.html`)
   - **service_role key** (secret, for the server only. Never put this in `index.html` or `owner.html`.)
6. Open `owner.html` and replace `YOUR-PROJECT` and `YOUR-ANON-KEY` at the top of the script with the first two values.

## 2. Anthropic (the assistant)

1. Go to https://console.anthropic.com, create an account, and turn on billing. The assistant will not work without it.
2. Create an API key under **API Keys** and copy it.

## 2b. Africa's Talking (text message for each booking)

Every new booking is texted to the workshop's number, +233 54 730 5045. This is the only place bookings are sent.

1. Go to https://africastalking.com and sign up. Choose **Ghana** and complete verification.
2. Create an application in the dashboard. Copy the **username** (`AT_USERNAME`) and the **API key** (`AT_API_KEY`). Use the live username, not the sandbox, for real messages.
3. Add funds or a bundle for SMS, and register a sender ID if the dashboard requires one.
4. Set `NOTIFY_NUMBER` to `+233547305045`.
5. Test by sending one booking. The text should arrive within a minute. If it doesn't, check the Vercel function logs.

## 3. Vercel (hosting)

1. Go to https://vercel.com and sign up with GitHub or email.
2. Put this folder in a GitHub repository (or use `npx vercel` from the folder to deploy directly).
3. In Vercel, click **Add New > Project** and import the repository. Leave the build settings empty. It is a plain static site with functions in `api/`.
4. Before deploying, add these **Environment Variables** (Project > Settings > Environment Variables). Use the values from steps 1 and 2:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ANTHROPIC_API_KEY`
   - `AT_USERNAME`, `AT_API_KEY` and `NOTIFY_NUMBER` (step 2b below)
5. Click **Deploy**. Vercel gives you a test address ending in `.vercel.app`.
6. Check the Vercel plan terms. The free **Hobby** plan is for personal, non-commercial projects, so a business site will likely need a paid plan.

## 4. Domain

1. Buy a domain from a registrar. Check the name is free first. Possible names: `autoperfectioncentre.com.gh` or `autoperfection.com.gh`. (`.com.gh` names are registered through a Ghanaian registrar.)
2. In Vercel: **Project > Settings > Domains**, add the domain, and follow the DNS instructions at your registrar.

## 5. Test it

1. Open the site and send a test booking. It should say "Request received".
2. Open `/owner`, sign in as the owner, and check the booking appears. Change its status, then download the CSV.
3. Ask the assistant a question. It should answer in a few seconds.
4. Delete the test booking in Supabase (**Table Editor > bookings**) when you're done.

## Known limits

- **Rate limits** are basic and per server instance. For stronger protection, turn on Vercel Firewall rate limiting.
- **Text messages cost money.** Each booking uses one SMS. Check Africa's Talking pricing for Ghana before launch.
- **Owner-only area** uses Supabase sign-in. Add two-factor authentication under **Authentication** if the owner wants it.
- **Draft wording** in the privacy section must be confirmed by the workshop before going live.
- **Facts on the page** (hours, services, phone number, rating) came from public Google listings. The owner must confirm them.
- **Photos, reviews and brand colours** are placeholders. Replace them with the workshop's own.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Public site, booking form, assistant |
| `owner.html` | Staff sign-in and booking list |
| `api/bookings.js` | Validates and saves a booking |
| `api/chat.js` | Answers visitor questions with Claude |
| `supabase/schema.sql` | Database tables and access rules |
| `package.json` | Tells Vercel the API files are ES modules (needed, or the booking form fails) |
| `vercel.json` | Clean URLs and basic security headers |
| `.env.example` | The three environment variables needed |
