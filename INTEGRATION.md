# Waste Reporting & Collection Management: install steps

1. **Database + storage**: paste `supabase/waste_schema.sql` into Supabase → SQL Editor → Run.
   (If you ran the earlier pickup-request version, uncomment the two `drop` lines at the top first.)
2. **Copy files** into your project, same paths:
   - `src/lib/waste.js`
   - `src/components/waste/WasteBits.jsx`
   - `src/pages/waste/WasteResident.jsx`, `WasteCollector.jsx`, `WasteAdmin.jsx`
3. **Routes** in `src/App.jsx` (inside the same layout/guard as your other dashboard routes):
   ```jsx
   import WasteResident from './pages/waste/WasteResident';
   import WasteCollector from './pages/waste/WasteCollector';
   import WasteAdmin from './pages/waste/WasteAdmin';

   <Route path="/app/resident/waste"  element={<WasteResident />} />
   <Route path="/app/collector/waste" element={<WasteCollector />} />
   <Route path="/app/admin/waste"     element={<WasteAdmin />} />
   ```
4. **Sidebar** (`components/layout/navConfig.js`): add a "Waste" link per role to the paths above,
   or switch the existing waste entry from `soon: true` to `to: '...'`.
5. **Test**: resident submits a report with a photo → collector sees it under Pending, sets In progress, then Completed → admin sees the counts and chart update.

Notes
- Photos are stored in the public `waste-images` bucket, in a folder per user. Anyone with the URL can view a photo; only the owner can upload to their folder.
- "Use my current location" needs HTTPS (works on Vercel and on localhost).
