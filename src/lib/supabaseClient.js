import { createClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const rawKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

const isValidUrl = (value) => {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
};

export const isSupabaseConfigured = isValidUrl(rawUrl) && rawKey.length > 20;

if (!isSupabaseConfigured) {
  console.warn(
    '[VERDEXA] Missing or invalid VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. ' +
      'URL must look like https://xxxx.supabase.co and the key must be the anon/public key. ' +
      'Fix the values in .env (local) or Vercel Environment Variables, then restart/redeploy.'
  );
}

// Placeholder values keep the app renderable (landing page, setup notice)
// instead of crashing to a white screen when the env values are wrong.
export const supabase = createClient(
  isSupabaseConfigured ? rawUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? rawKey : 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);
