# Connecting Khosi's site: bookings, email, WhatsApp and the Khosi area

The code is ready. These steps create the accounts and switch everything on.
Allow about 30 minutes. Passwords and secret keys are only ever typed into
Supabase, Google or Vercel, never into the code or the chat.

---

## 1. Supabase (her database, photos and login)

1. Go to **supabase.com**, sign up (free), click **New project**.
   - Name: `khosi`
   - Region: **South Africa (Cape Town)** if offered, otherwise the closest one
   - Database password: let Supabase generate it and save it in your password manager
2. When the project is ready, open **SQL Editor → New query**.
   Paste everything in `supabase/schema.sql`, then click **Run**. It should say *Success*.
3. **Authentication → Users → Add user → Create new user**
   - Email: her email address (this is what her username points to)
   - Password: she can set it here, or you set a temporary one and she changes it in the Khosi area
   - Tick **Auto confirm user**
4. Back in **SQL Editor**, run this line with her email in it:
   ```sql
   insert into public.admins (email) values ('her-email@gmail.com');
   ```
5. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up".
   (Only the login you created can get in.)
6. **Authentication → URL Configuration**
   - Site URL: `https://khosi-nine.vercel.app`
   - Redirect URLs: add `https://khosi-nine.vercel.app/khosi/`
   (This makes "Forgot password?" emails link back to her area.)
7. **Project Settings → API Keys**: copy the **Project URL** and the **publishable key**,
   and send them to Claude with her login email. Those three go in `config.js`.
   Also find the **secret key** there; it's needed in step 4 below, but don't share it.

## 2. Gmail (email alerts)

Use the Gmail account the alerts should come from (ideally hers).

1. Google Account → **Security** → turn on **2-Step Verification** (required for the next step).
2. Search the Google Account page for **App passwords**, create one named `Khosi site`.
3. Google shows a 16-letter password once. Keep it ready for step 4. Don't send it to anyone.

## 3. WhatsApp alerts to her phone (CallMeBot, free)

1. On her phone, open **callmebot.com → WhatsApp API** and save the bot's number shown there as a contact
   (it changes from time to time, so take it from their page).
2. Send it this WhatsApp message: `I allow callmebot to send me messages`
3. It replies with an **API key**. Keep it for step 4.

The **"Message on WhatsApp"** button for clients doesn't need any of this:
she types her number in the Khosi area → Profile → WhatsApp number.

## 4. Vercel (switch the booking functions on)

Vercel → project **khosi** → **Settings → Environment Variables**. Add each of these
(Environment: Production, Preview and Development):

| Name | Value |
|---|---|
| `SUPABASE_URL` | Project URL from Supabase step 7 |
| `SUPABASE_SECRET_KEY` | the Supabase **secret** key (starts `sb_secret_`) |
| `GMAIL_USER` | the Gmail address from section 2 |
| `GMAIL_APP_PASSWORD` | the 16-letter app password |
| `NOTIFY_EMAIL` | where booking alerts go (optional; defaults to `GMAIL_USER`) |
| `CALLMEBOT_PHONE` | her WhatsApp number with country code, e.g. `+27821234567` |
| `CALLMEBOT_APIKEY` | the key CallMeBot sent |
| `SITE_URL` | `https://khosi-nine.vercel.app` |

Then **Deployments → ⋯ on the latest → Redeploy** so the functions pick them up.

## 5. Finish

Tell Claude it's done. Claude fills in `config.js`, pushes, and tests a real booking end to end.

---

### How it works day to day

- **Her area:** the **Khosi** button at the bottom of the site → username `khosi` + her password.
- **Bookings tab:** accept or decline requests, switch between *Requests* and *Instant* booking,
  add jobs, holds and days off.
- **Gallery:** add photos from her phone; the first one is the big photo at the top.
- **Travel / Profile:** trips, bio, measurements, contact details, rates.
- Changes show on the site straight away; nothing needs pushing.
