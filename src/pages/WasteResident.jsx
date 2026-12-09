import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { supabase, BUCKET, CATEGORIES, fmtDate } from '../../lib/waste';
import {
  Card, CategoryBadge, Empty, LocationLine, PageTitle, StatusBadge, Thumb, btnGhost, btnPrimary, inputCls,
} from '../../components/waste/WasteBits';

const blank = { category: 'general', description: '', location_text: '' };
const MAX_MB = 5;

export default function WasteResident() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(blank);
  const [coords, setCoords] = useState(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [locating, setLocating] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('waste_reports').select('*').order('created_at', { ascending: false });
    if (error) toast.error(error.message);
    else setReports(data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function pickFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) return toast.error('Please choose an image file');
    if (f.size > MAX_MB * 1024 * 1024) return toast.error(`Image must be under ${MAX_MB} MB`);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function useMyLocation() {
    if (!navigator.geolocation) return toast.error('Location is not supported on this device');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocating(false); toast.success('Location captured'); },
      () => { setLocating(false); toast.error('Could not get your location. Type it instead.'); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function submit(e) {
    e.preventDefault();
    const hasLocation = form.location_text.trim() || coords;
    if (!hasLocation && !file) return toast.error('Add a location or a photo of the waste');

    setSaving(true);
    try {
      let image_path = null;
      if (file) {
        const { data: { user } } = await supabase.auth.getUser();
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
        image_path = `${user.id}/${Date.now()}.${ext}`;
        const up = await supabase.storage.from(BUCKET).upload(image_path, file, { contentType: file.type });
        if (up.error) throw up.error;
      }
      const { error } = await supabase.from('waste_reports').insert({
        category: form.category,
        description: form.description.trim() || null,
        location_text: form.location_text.trim() || null,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        image_path,
      });
      if (error) {
        if (image_path) await supabase.storage.from(BUCKET).remove([image_path]);
        throw error;
      }
      toast.success('Report submitted. Thank you!');
      setForm(blank); setCoords(null); setFile(null); setPreview(null);
      load();
    } catch (err) {
      toast.error(err.message || 'Could not submit report');
    } finally {
      setSaving(false);
    }
  }

  async function remove(r) {
    const { error } = await supabase.from('waste_reports').delete().eq('id', r.id);
    if (error) return toast.error(error.message);
    if (r.image_path) await supabase.storage.from(BUCKET).remove([r.image_path]);
    toast.success('Report removed');
    load();
  }

  const open = reports.filter((r) => r.status !== 'completed').length;
  const done = reports.filter((r) => r.status === 'completed').length;

  return (
    <div className="animate-fade-up">
      <PageTitle title="Report waste" subtitle={`${open} open · ${done} resolved`} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="New report" className="lg:col-span-1">
          <form onSubmit={submit} className="space-y-3">
            <label className="block text-sm text-ink-soft">Waste category
              <select className={`${inputCls} mt-1`} value={form.category} onChange={set('category')}>
                {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>

            <label className="block text-sm text-ink-soft">Location
              <input className={`${inputCls} mt-1`} value={form.location_text} onChange={set('location_text')} placeholder="Street, landmark, area" />
            </label>
            <div className="flex items-center gap-2">
              <button type="button" className={btnGhost} onClick={useMyLocation} disabled={locating}>
                {locating ? 'Locating…' : 'Use my current location'}
              </button>
              {coords && <span className="text-xs text-forest-600">GPS added ✓</span>}
            </div>

            <div className="text-sm text-ink-soft">Photo
              <input type="file" accept="image/*" capture="environment" onChange={pickFile}
                className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-forest-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-forest-700" />
              {preview && <img src={preview} alt="Preview" className="mt-2 h-32 w-full rounded-lg object-cover" />}
            </div>

            <label className="block text-sm text-ink-soft">Details (optional)
              <textarea rows={3} className={`${inputCls} mt-1`} value={form.description} onChange={set('description')} placeholder="How much waste? How long has it been there?" />
            </label>

            <p className="text-xs text-ink-muted">Provide a location, a photo, or both.</p>
            <button className={`${btnPrimary} w-full`} disabled={saving}>{saving ? 'Submitting…' : 'Submit report'}</button>
          </form>
        </Card>

        <Card title="My reports" className="lg:col-span-2">
          {loading ? <p className="text-sm text-ink-muted">Loading…</p> : reports.length === 0 ? (
            <Empty>You haven't reported anything yet.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {reports.map((r) => (
                <li key={r.id} className="flex gap-3 py-3">
                  <Thumb path={r.image_path} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><CategoryBadge category={r.category} /><StatusBadge status={r.status} /></div>
                    <LocationLine report={r} />
                    {r.description && <p className="truncate text-xs text-ink-soft">{r.description}</p>}
                    <p className="text-xs text-ink-muted">
                      Reported {fmtDate(r.created_at)}{r.status === 'completed' && ` · Collected ${fmtDate(r.completed_at)}`}
                    </p>
                  </div>
                  {r.status === 'pending' && <button className={`${btnGhost} self-start`} onClick={() => remove(r)}>Delete</button>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
