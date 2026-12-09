# VERDEXA

**Smarter Communities. Greener Futures.**
Smart Community Sustainability Management System — Sustainability & Resource Management track.

## Feature 01: Authentication, Users & Role-Based Dashboards

Stack: React + Vite, Tailwind CSS 3, Supabase (Postgres + Auth), React Router, Lucide, React Hot Toast, Recharts.

### Setup

1. **Install**
   ```bash
   npm install
   ```
2. **Create a Supabase project** at supabase.com.
3. **Run the schema**: open *SQL Editor*, paste `supabase/schema.sql`, run it.
4. **Environment**: copy `.env.example` to `.env`, fill in *Project Settings → API* values.
5. **Auth settings** (Authentication → Providers → Email): for fast demos, turn off "Confirm email". Otherwise users must confirm by email before signing in.
6. **Run**
   ```bash
   npm run dev
   ```
7. **Create your first admin**: register in the app, then run in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
   Sign out and back in (or refresh) to land on the admin dashboard.


### Email OTP verification

New accounts verify with a 6-digit code sent by email (`/verify-email`). Unverified users who try to sign in are sent a fresh code automatically.

Supabase setup (required):
1. Authentication → Sign In / Providers → Email → **Confirm email ON**.
2. Authentication → Emails → Templates → **Confirm signup**: replace the body so it shows the code:
   ```html
   <h2>Verify your VERDEXA account</h2>
   <p>Your verification code is:</p>
   <p style="font-size:28px;font-weight:700;letter-spacing:6px">{{ .Token }}</p>
   <p>This code expires shortly. If you didn't sign up, ignore this email.</p>
   ```
   (If the template still contains `{{ .ConfirmationURL }}` and no `{{ .Token }}`, users get a link and no code.)
3. Authentication → Emails → SMTP: Supabase's built-in sender is limited to a few emails per hour. Add your own SMTP provider (Resend, Brevo, Gmail app password…) for demos with many users.
4. Optional: Authentication → Sign In / Providers → Email → set **Email OTP expiration** and length (6 digits recommended).

### Roles

| Role | Dashboard | Notes |
| --- | --- | --- |
| `resident` | `/app/resident` | Default on sign-up |
| `collector` | `/app/collector` | Selectable on sign-up |
| `admin` | `/app/admin`, `/app/admin/users` | Never self-assignable; promoted via SQL or by another admin |

### Security model

- A database trigger creates the `profiles` row on sign-up and **forces the role to `resident` or `collector`** regardless of what the client sends.
- Row Level Security: users read/update only their own profile; admins read/update all.
- A `BEFORE UPDATE` trigger stops non-admins from changing `role`, `is_active` or `email`.
- Front-end route guards (`ProtectedRoute`) improve UX; the database rules are the real enforcement.

### Structure

```
src/
  components/ui/       Button, Input, Card, Badge, StatCard, Logo, Spinner, EmptyState
  components/layout/   DashboardLayout, Sidebar, Topbar, PageHeader, navConfig
  components/auth/     AuthLayout, RouteGuards
  context/AuthContext  session + profile + auth actions
  lib/                 supabaseClient, constants (roles, brand)
  pages/               Landing, Login, Register, ForgotPassword, Profile, StatusPages
  pages/dashboards/    Resident, Collector, Admin
  pages/admin/         Users
supabase/schema.sql
```

### Adding a future module

1. Add its page under `src/pages/<module>/` and a route in `src/App.jsx`.
2. In `components/layout/navConfig.js`, remove `soon: true` and add a `to` path.
3. Reuse `PageHeader`, `Card`, `StatCard`, `Button`, `Input`.

### Design tokens (tailwind.config.js)

Forest Green `#176B3A` (`forest-600`), Mint `#DDF3E2` (`mint` / `forest-100`), Background `#F8FAF8` (`canvas`), Text `#202820` (`ink`).
