import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [initializing, setInitializing] = useState(true); // resolving the stored session
  const [resolvedFor, setResolvedFor] = useState(null); // user id whose profile fetch has finished

  const user = session?.user ?? null;
  const userId = user?.id ?? null;

  // 1. Resolve the session and subscribe to auth changes.
  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session);
      })
      .catch((err) => console.error('[VERDEXA] Could not read session', err))
      .finally(() => active && setInitializing(false));

    // Keep this callback synchronous: awaiting Supabase calls inside it can deadlock.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // 2. Load the profile whenever the signed-in user changes.
  const fetchProfile = useCallback(async (id) => {
    // The signup trigger may land a moment after the session, so retry briefly.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      if (data) return data;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
    return null;
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setResolvedFor(null);
      return undefined;
    }
    let active = true;
    fetchProfile(userId)
      .then((data) => active && setProfile(data))
      .catch((err) => {
        console.error('[VERDEXA] Failed to load profile', err);
        if (active) setProfile(null);
      })
      .finally(() => active && setResolvedFor(userId));
    return () => {
      active = false;
    };
  }, [userId, fetchProfile]);

  // Auth actions ------------------------------------------------
  const signUp = useCallback(async ({ email, password, fullName, role, phone, community }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, role, phone, community },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });
    if (error) throw error;
    // data.session is null when email confirmation is required.
    return { needsConfirmation: !data.session };
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }, []);

  const verifyOtp = useCallback(async ({ email, token }) => {
    const { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'signup' });
    if (error) throw error;
    return data;
  }, []);

  const resendOtp = useCallback(async (email) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setProfile(null);
  }, []);

  const resetPassword = useCallback(async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) throw error;
  }, []);

  const updateProfile = useCallback(
    async (updates) => {
      if (!userId) throw new Error('Not signed in');
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', userId)
        .select()
        .single();
      if (error) throw error;
      setProfile(data);
      return data;
    },
    [userId]
  );

  const value = useMemo(
    () => ({
      session,
      user,
      profile,
      role: profile?.role ?? null,
      isAuthenticated: Boolean(user),
      loading: initializing || (Boolean(userId) && resolvedFor !== userId),
      signUp,
      signIn,
      verifyOtp,
      resendOtp,
      signOut,
      resetPassword,
      updateProfile,
    }),
    [session, user, userId, profile, initializing, resolvedFor, signUp, signIn, verifyOtp, resendOtp, signOut, resetPassword, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
