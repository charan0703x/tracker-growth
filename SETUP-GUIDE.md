# BizGrowth Labs – Instagram Growth Tracker (Auto-Track Public Reels via Apify)

No Facebook Page, no Meta App, and no client login required! Just paste any public Instagram Reel URL and your site automatically pulls the thumbnail, caption, publish date, and live views every day.

## Step 1: Free Cloud Database (Supabase)
1. Go to **supabase.com** → **New Project** (`bizgrowth-tracker`, region: Mumbai).
2. Open **SQL Editor** → **New query** → paste `supabase-schema.sql` → click **Run**.
3. Open **Project Settings** (gear icon) → **Data API** (copy **Project URL**) and **API Keys** (copy **Secret key** / `service_role`).

## Step 2: Free Public Reel API Key (Apify)
1. Go to **apify.com** → sign up free (includes **$5/month free credits**, enough for hundreds of Reel syncs).
2. In the left sidebar, click **Settings** → **API & Integrations**.
3. Copy your **Personal API Token** (starts with `apify_api_...`).

## Step 3: Upload to GitHub (Browser Only)
1. Create a new private repo on **github.com** (e.g. `bizgrowth-ig-tracker`).
2. Click **uploading an existing file**, drag **all unzipped items** (`index.html`, `package.json`, `vercel.json`, `supabase-schema.sql`, `SETUP-GUIDE.md`, and the `api` folder) into the box, and click **Commit changes**.

## Step 4: Deploy on Vercel (Free Tier)
1. Go to **vercel.com** → **Add New → Project** → Import `bizgrowth-ig-tracker` (Framework Preset: **Other**).
2. Expand **Environment Variables** and add these 4 values:
   - `SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase Secret key
   - `ADMIN_PASSCODE` = `07052006`
   - `APIFY_API_TOKEN` = your Apify Personal API Token
3. Click **Deploy**.

## How It Works Once Live
- Sign in to your live `.vercel.app` Admin Panel with `07052006` and click **New Client**.
- Click **Reels** → **+ Add Reel** → paste **any public Instagram Reel URL** → click **Add Reel**.
- Thumbnail, caption, publish date, and real view count are pulled automatically within seconds—and Vercel's daily cron job updates all Reels automatically every morning at 11:30 AM IST (or anytime you click **Sync All IG**).
