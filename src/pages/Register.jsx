import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Home, Lock, Mail, Phone, Truck, User } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from '../components/auth/AuthLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import { ROLE_META, ROLES } from '../lib/constants';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const roleOptions = [
  { value: ROLES.RESIDENT, icon: Home },
  { value: ROLES.COLLECTOR, icon: Truck },
];

export default function Register() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    community: '',
    password: '',
    confirm: '',
    role: ROLES.RESIDENT,
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const validate = () => {
    const next = {};
    if (form.fullName.trim().length < 2) next.fullName = 'Enter your full name';
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address';
    if (form.phone && !/^[0-9+()\-\s]{7,20}$/.test(form.phone)) next.phone = 'Enter a valid phone number';
    if (form.password.length < 8) next.password = 'Use at least 8 characters';
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const { needsConfirmation } = await signUp({
        email: form.email.trim(),
        password: form.password,
        fullName: form.fullName.trim(),
        role: form.role,
        phone: form.phone.trim(),
        community: form.community.trim(),
      });
      if (needsConfirmation) {
        toast.success('Account created. Enter the code we emailed you.');
        navigate('/verify-email', { replace: true, state: { email: form.email.trim(), justSent: true } });
      } else {
        toast.success('Welcome to VERDEXA');
        navigate('/app', { replace: true });
      }
    } catch (err) {
      toast.error(err.message || 'Could not create your account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join your community on VERDEXA."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-forest-600 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <fieldset>
          <legend className="label">I am joining as</legend>
          <div className="grid grid-cols-2 gap-3">
            {roleOptions.map(({ value, icon: Icon }) => {
              const active = form.role === value;
              return (
                <label
                  key={value}
                  className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-3.5 transition-colors duration-200 ${
                    active ? 'border-forest-600 bg-mint/60 ring-1 ring-forest-600' : 'border-line bg-white hover:bg-forest-50'
                  }`}
                >
                  <input type="radio" name="role" value={value} checked={active} onChange={set('role')} className="sr-only" />
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Icon className="h-4 w-4 text-forest-600" />
                    {ROLE_META[value].label}
                  </span>
                  <span className="text-xs leading-snug text-ink-soft">{ROLE_META[value].description}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <Input label="Full name" icon={User} autoComplete="name" placeholder="Asha Verma" value={form.fullName} onChange={set('fullName')} error={errors.fullName} />
        <Input label="Email" type="email" icon={Mail} autoComplete="email" placeholder="you@community.org" value={form.email} onChange={set('email')} error={errors.email} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Phone (optional)" type="tel" icon={Phone} autoComplete="tel" placeholder="+91 98765 43210" value={form.phone} onChange={set('phone')} error={errors.phone} />
          <Input label="Community (optional)" icon={Building2} placeholder="Green Park Society" value={form.community} onChange={set('community')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Password" type="password" icon={Lock} autoComplete="new-password" placeholder="Min. 8 characters" value={form.password} onChange={set('password')} error={errors.password} />
          <Input label="Confirm password" type="password" icon={Lock} autoComplete="new-password" placeholder="Repeat password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        </div>

        <Button type="submit" className="w-full" loading={submitting} disabled={!isSupabaseConfigured}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
