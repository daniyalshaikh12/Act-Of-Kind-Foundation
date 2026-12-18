# Act of Kind Foundation (Supabase edition)

Static website (Cloudflare Pages) + Supabase (database, admin login, private screenshot storage, server functions) + Resend (emails) + Cloudflare Turnstile (free spam check). Everything runs on free plans; you only pay for the domain.

## How it fits together

- **Posts, settings, donations, volunteers and messages** are rows in the Supabase database. Photos for posts are files in the public `media` bucket. Donation screenshots are files in the private `proofs` bucket.
- **Visitors never write to the database directly.** Forms go to Edge Functions, which check the spam token (Turnstile), validate the input, rate-limit by IP and email, and only then save and send emails.
- **Only the admin account can read** donations, volunteers and messages, or publish posts. This is enforced by database rules (RLS), not just by the website.
- **Emails (Resend):** donor gets "thank you, we are verifying" on submit and "verified" (or "could not verify") when you approve or reject. Volunteers and contact senders get a confirmation. You get a notification of each new submission.
- **Screenshots** are deleted after 60 days by a daily GitHub Action. The donation record (name, amount, reference, status) stays.

## Setup (about 45 minutes)

### 1. Supabase
1. Create a project at supabase.com.
2. **SQL Editor:** paste and run all of `supabase/schema.sql`.
3. **Authentication > Sign In / Providers:** turn **off** "Allow new users to sign up". Turn on MFA if offered.
4. **Authentication > Users > Add user:** create your admin account (email + long password).
5. Run this in the SQL Editor with your email, to make that account the admin:
   ```sql
   update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data,'{}'::jsonb) || '{"role":"admin"}'::jsonb where email = 'you@example.com';
   ```
6. **Project Settings > API:** note the Project URL and the `anon` public key.

### 2. Turnstile (free spam check)
Cloudflare dashboard > Turnstile > Add site. Enter your domain. Copy the **site key** (public) and **secret key** (private).

### 3. Resend (emails)
1. Create a Resend account, add your domain, and add the DNS records it shows (SPF/DKIM). Wait until it says verified.
2. Create an API key.
3. Pick a sender such as `Act of Kind Foundation <hello@yourdomain.org>`. It must use your verified domain.
4. Check Resend's current free-plan sending limits for your expected volume.

### 4. Deploy the functions
Install the Supabase CLI, then:
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set \
  SITE_URL=https://yourdomain.org \
  TURNSTILE_SECRET=... \
  RESEND_API_KEY=... \
  EMAIL_FROM="Act of Kind Foundation <hello@yourdomain.org>" \
  NOTIFY_EMAIL=you@yourdomain.org \
  CRON_SECRET=$(openssl rand -hex 24) \
  HASH_SALT=$(openssl rand -hex 24) \
  PROOF_RETENTION_DAYS=60
supabase functions deploy submit-donation submit-form review-donation cleanup-proofs --no-verify-jwt
```
`SITE_URL` may list several origins separated by commas (add `http://localhost:8788` for local testing). Keep the `CRON_SECRET` value for step 6.

### 5. Website config and hosting
1. Edit `public/js/config.js`: Supabase URL, anon key, Turnstile **site** key. These three are public by design. **Never put the service-role key, Turnstile secret, Resend key or CRON_SECRET in `public/`.**
2. Push this folder to a **private** GitHub repo.
3. Cloudflare Pages > Create project > connect the repo. Build command: none. Output directory: `public`.
4. Add your custom domain in Pages. Update `SITE_URL` (step 4) to match the final domain if needed.
5. `public/_headers` already sets a strict Content-Security-Policy and other security headers.

### 6. GitHub Actions (free automation)
Repo > Settings > Secrets and variables > Actions, add:
- `SUPABASE_URL` and `SUPABASE_ANON_KEY` (keep-alive ping every 3 days, avoids free-plan pausing)
- `CRON_SECRET` (same value as step 4; daily screenshot cleanup)
- `SUPABASE_DB_URL` (Project Settings > Database > connection string; weekly backup as a 30-day artifact)

The backup contains donor names and emails, so keep the repo **private**. Backups cover the database only. Screenshots are meant to expire.

### 7. First run
1. Open your site > footer > **Admin login**. Sign in.
2. **Settings:** enter currency (e.g. PKR), bank name, account title, IBAN, contact line.
3. Publish a first post.
4. Do a test donation with your own email. Check you get the "thank you" email, then Approve it and check the "verified" email.

## Security checklist (test before launch)
- [ ] In a private window, open the browser console and run `await fetch('YOUR_SUPABASE_URL/rest/v1/donations?select=*', {headers:{apikey:'YOUR_ANON_KEY'}}).then(r=>r.status)`: expect an error status (401/403), never donor data.
- [ ] A non-admin account (if you ever create one) cannot see the Donations tab data.
- [ ] Sign-ups are disabled in Supabase Auth.
- [ ] The service-role key appears nowhere in the repo.
- [ ] You receive the Turnstile widget on all three forms.
- [ ] Rate limits: more than about 6 donation submissions an hour from one connection are refused.

Remaining risks: Supabase and Resend are third parties that process donor data; the free plan has no automatic backups (the Action is your backup); Turnstile and rate limits reduce but cannot eliminate abuse; an admin account without MFA is only as strong as its password. Have a legal adviser review how you store and use donor data and write your privacy notice. Approving a donation only changes its status here, so always confirm the money reached your bank account first.

## Posts: photos or videos?
Posts are saved in the database (`posts` table). **Use photos as the main format**: they are small after automatic compression, load fast, and fit the 1 GB free storage. For video, **upload to YouTube (unlisted works) and paste the link** into the post form. The site embeds it with YouTube's privacy-enhanced player, so your Supabase storage stays free. Avoid uploading video files directly to Supabase on the free plan. Only publish photos or videos of children or elders with documented permission, and avoid showing faces where consent is unclear.

## Files
```
public/            the website (index.html, css, js, img, _headers)
supabase/schema.sql      tables, security rules, storage buckets
supabase/functions/      submit-donation, submit-form, review-donation, cleanup-proofs
.github/workflows/       keepalive, cleanup, backup
```
