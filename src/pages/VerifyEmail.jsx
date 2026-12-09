import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, MailCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from '../components/auth/AuthLayout';
import Button from '../components/ui/Button';
import OtpInput from '../components/ui/OtpInput';
import { useAuth } from '../context/AuthContext';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

export default function VerifyEmail() {
  const { verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email;

  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  // If we arrive right after a code was sent, start the cooldown immediately.
  const [cooldown, setCooldown] = useState(location.state?.justSent ? RESEND_SECONDS : 0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Opened directly without an email → send them to sign in.
  if (!email) return <Navigate to="/login" replace />;

  const submit = async (token = code) => {
    if (token.length !== CODE_LENGTH) {
      setError(`Enter the ${CODE_LENGTH}-digit code`);
      return;
    }
    setError('');
    setVerifying(true);
    try {
      await verifyOtp({ email, token });
      toast.success('Email verified. Welcome to VERDEXA!');
      navigate('/app', { replace: true });
    } catch (err) {
      setError(err.message?.toLowerCase().includes('expired') ? 'This code has expired. Request a new one.' : 'That code is incorrect or expired.');
      setCode('');
    } finally {
      setVerifying(false);
    }
  };

  const handleChange = (value) => {
    setCode(value);
    setError('');
    if (value.length === CODE_LENGTH) submit(value); // auto-submit when complete
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await resendOtp(email);
      toast.success('A new code is on its way');
      setCooldown(RESEND_SECONDS);
      setCode('');
    } catch (err) {
      toast.error(err.message || 'Could not resend the code');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Verify your email"
      subtitle={`We sent a ${CODE_LENGTH}-digit code to ${email}.`}
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-forest-600 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
      }
    >
      <div className="flex items-center gap-3 rounded-xl bg-mint p-4 text-sm text-forest-800">
        <MailCheck className="h-5 w-5 shrink-0 text-forest-600" />
        <p>Check your inbox (and spam folder). The code expires after a short time.</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-4"
      >
        <OtpInput value={code} onChange={handleChange} length={CODE_LENGTH} disabled={verifying} error={Boolean(error)} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full" loading={verifying} disabled={code.length !== CODE_LENGTH}>
          Verify and continue
        </Button>
      </form>

      <p className="text-center text-sm text-ink-soft">
        Didn’t get it?{' '}
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="font-medium text-forest-600 hover:underline disabled:cursor-not-allowed disabled:text-ink-muted disabled:no-underline"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending…' : 'Resend code'}
        </button>
      </p>
    </AuthLayout>
  );
}
