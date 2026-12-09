import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from '../components/auth/AuthLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabaseClient';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { signIn, resendOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const validate = () => {
    const next = {};
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Enter a valid email address';
    if (!form.password) next.password = 'Enter your password';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await signIn({ email: form.email.trim(), password: form.password });
      toast.success('Welcome back');
      // Role-based redirect happens via /app → RoleRedirect once the profile loads.
      navigate(location.state?.from?.pathname || '/app', { replace: true });
    } catch (err) {
      if (err.code === 'email_not_confirmed' || /not confirmed/i.test(err.message || '')) {
        try {
          await resendOtp(form.email.trim());
          toast('Please verify your email first. We sent you a new code.');
        } catch {
          toast.error('Please verify your email first.');
        }
        navigate('/verify-email', { state: { email: form.email.trim(), justSent: true } });
      } else {
        toast.error(err.message || 'Could not sign in');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your VERDEXA workspace."
      footer={
        <>
          New to VERDEXA?{' '}
          <Link to="/register" className="font-medium text-forest-600 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input label="Email" type="email" icon={Mail} autoComplete="email" placeholder="you@community.org" value={form.email} onChange={set('email')} error={errors.email} />
        <Input label="Password" type="password" icon={Lock} autoComplete="current-password" placeholder="Your password" value={form.password} onChange={set('password')} error={errors.password} />
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm font-medium text-forest-600 hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" loading={submitting} disabled={!isSupabaseConfigured}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
