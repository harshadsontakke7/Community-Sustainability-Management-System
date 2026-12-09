import { AlertTriangle } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabaseClient';

export default function SetupNotice() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <p>
        Supabase isn’t configured yet. Copy <code className="font-mono">.env.example</code> to{' '}
        <code className="font-mono">.env</code>, add your project URL and anon key, then restart the dev server.
      </p>
    </div>
  );
}
