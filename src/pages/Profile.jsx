import { useEffect, useState } from 'react';
import { Building2, Mail, MapPin, Phone, ShieldCheck, User } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../components/layout/PageHeader';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { ROLE_META } from '../lib/constants';

export default function Profile() {
  const { profile, updateProfile } = useAuth();
  const [form, setForm] = useState({ full_name: '', phone: '', community: '', address: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (profile) {
      setForm({
        full_name: profile.full_name ?? '',
        phone: profile.phone ?? '',
        community: profile.community ?? '',
        address: profile.address ?? '',
      });
    }
  }, [profile]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (form.full_name.trim().length < 2) {
      setError('Enter your full name');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await updateProfile({
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        community: form.community.trim() || null,
        address: form.address.trim() || null,
      });
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.message || 'Could not save changes');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Profile" subtitle="Manage your personal details." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Personal details" className="lg:col-span-2">
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <Input label="Full name" icon={User} value={form.full_name} onChange={set('full_name')} error={error} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Phone" type="tel" icon={Phone} value={form.phone} onChange={set('phone')} />
              <Input label="Community" icon={Building2} value={form.community} onChange={set('community')} />
            </div>
            <Input label="Address" icon={MapPin} value={form.address} onChange={set('address')} />
            <div className="flex justify-end pt-2">
              <Button type="submit" loading={saving}>
                Save changes
              </Button>
            </div>
          </form>
        </Card>

        <Card title="Account">
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="flex items-center gap-2 text-ink-muted"><Mail className="h-4 w-4" /> Email</dt>
              <dd className="mt-1 break-all font-medium">{profile?.email}</dd>
            </div>
            <div>
              <dt className="flex items-center gap-2 text-ink-muted"><ShieldCheck className="h-4 w-4" /> Role</dt>
              <dd className="mt-1"><Badge>{ROLE_META[profile?.role]?.label}</Badge></dd>
            </div>
            <div>
              <dt className="text-ink-muted">Member since</dt>
              <dd className="mt-1 font-medium">
                {profile?.created_at ? new Date(profile.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'}
              </dd>
            </div>
          </dl>
          <p className="mt-5 text-xs text-ink-muted">Your role and email can only be changed by a community admin.</p>
        </Card>
      </div>
    </>
  );
}
