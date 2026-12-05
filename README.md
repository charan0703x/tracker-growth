# BizGrowth Labs – Instagram Growth Tracker

Client-facing Instagram Reel growth tracking platform for **BizGrowth Labs**.

## Files (Flat Root Structure for GitHub Web Upload)
- `index.html` — Complete self-contained application (Admin Panel + isolated Client Portals). Automatically detects your live Vercel URL for all private client links.
- `vercel.json` — Clean URL routing so `/client/<slug>` links work directly on Vercel.
- `README.md` — Deployment guide.

## Deploy Free on Vercel via GitHub (No Custom Domain Needed)
1. Create a new repository on GitHub (e.g. `bizgrowth-ig-tracker`).
2. Click **uploading an existing file** and drag-and-drop `index.html`, `vercel.json`, and `README.md` into the root folder, then click **Commit changes**.
3. Open Vercel → **Add New → Project** → Import your GitHub repository → leave Framework Preset as **Other** → Click **Deploy**.
4. Vercel will automatically give you a free live link like `https://bizgrowth-ig-tracker.vercel.app`. All client URLs will automatically use that live URL (e.g. `https://bizgrowth-ig-tracker.vercel.app/client/clientname`).

## Access
- **Admin Panel:** `/` or `/admin` (Passcode: `07052006`)
- **Client Portals:** `/client/<client-slug>`
