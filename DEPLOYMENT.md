# Deploying VERDEXA: GitHub + Vercel

## 1. Push to GitHub

Create an empty repository on github.com (no README, no .gitignore), then in the project folder:

```bash
git init
git add .
git commit -m "feat: VERDEXA authentication, roles and dashboards"
git branch -M main
git remote add origin https://github.com/<your-username>/verdexa.git
git push -u origin main
```

`.gitignore` already excludes `node_modules`, `dist` and `.env`. **Never commit `.env`.**
Only `.env.example` (placeholders) belongs in the repo.

## 2. Deploy on Vercel

1. Go to vercel.com, sign in with GitHub, click **Add New → Project**, and import the `verdexa` repo.
2. Vercel detects Vite automatically (settings also come from `vercel.json`):
   - Build command: `npm run build`
   - Output directory: `dist`
3. Open **Environment Variables** and add both (Production, Preview and Development):

   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
   | `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → `anon` `public` key |

4. Click **Deploy**. Every later push to `main` redeploys automatically.

`vercel.json` rewrites all routes to `index.html`, so refreshing `/app/admin` or `/login` works instead of returning 404.

## 3. Tell Supabase about your live URL (required)

Without this, email confirmation and password-reset links point to the wrong place.

Supabase → **Authentication → URL Configuration**:
- **Site URL:** `https://<your-app>.vercel.app`
- **Redirect URLs:** add `https://<your-app>.vercel.app/**` (and `http://localhost:5173/**` for local dev)

## 4. Pre-launch checklist

- [ ] `supabase/schema.sql` has been run in the Supabase SQL Editor
- [ ] Both env vars are set in Vercel (redeploy after changing them; Vite bakes them in at build time)
- [ ] Site URL and Redirect URLs updated in Supabase
- [ ] For demos, "Confirm email" is disabled in Authentication → Providers → Email
- [ ] First admin created: `update public.profiles set role = 'admin' where email = 'you@example.com';`
- [ ] Test register → login → dashboard → refresh on a deep link → sign out

## Troubleshooting

| Problem | Fix |
| --- | --- |
| "Supabase isn't configured" banner | Env vars missing in Vercel; add them and redeploy |
| 404 on page refresh | Make sure `vercel.json` is committed |
| Reset/confirm link goes to localhost | Fix Site URL in Supabase (step 3) |
| "We couldn't load your profile" | `schema.sql` wasn't run, or the user was created before it was |
| Build fails on Vercel | Check Node version is 18+ (Project Settings → General) |
