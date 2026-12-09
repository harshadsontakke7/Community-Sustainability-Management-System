/**
 * Sustainability Challenges signup & leaderboard service.
 * Uses Supabase when configured; falls back cleanly to localStorage demo state.
 */

import { isSupabaseConfigured, supabase } from './supabaseClient';

const STORAGE_KEY = 'verdexa_challenges_demo_v1';

const SEED_SIGNUPS = {
  hh_ka_01: {
    'plastic-free-market': {
      signed_up: true,
      completed_activities: ['cloth_bag', 'refill_bottle'],
    },
    'water-wise-household': {
      signed_up: true,
      completed_activities: ['fix_leak', 'reuse_ro_water'],
    },
  },
  soc_mh_101: {
    'ac-24-power-saver': {
      signed_up: true,
      completed_activities: ['ac_24c', 'offpeak_laundry'],
    },
    'society-segregation-pledge': {
      signed_up: true,
      completed_activities: ['clean_dry_plastic'],
    },
  },
};

export const SAMPLE_LEADERBOARD = [
  { name: 'Ananya R. (KA)', points: 165 },
  { name: 'Pune Flat 305 (MH)', points: 130 },
  { name: 'Greenwood Block B', points: 95 },
  { name: 'Kochi Villa 12 (KL)', points: 70 },
];

function loadDemoSignups() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  saveDemoSignups(SEED_SIGNUPS);
  return structuredClone ? structuredClone(SEED_SIGNUPS) : JSON.parse(JSON.stringify(SEED_SIGNUPS));
}

function saveDemoSignups(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export async function getChallengeSignups(userId, subjectKey) {
  const key = subjectKey || userId || 'hh_ka_01';
  if (isSupabaseConfigured && userId) {
    try {
      const { data, error } = await supabase
        .from('challenge_signups')
        .select('event_key, signed_up, completed_activities')
        .eq('user_id', userId);
      if (!error && Array.isArray(data)) {
        const mapped = {};
        for (const row of data) {
          mapped[row.event_key] = {
            signed_up: Boolean(row.signed_up),
            completed_activities: Array.isArray(row.completed_activities) ? row.completed_activities : [],
          };
        }
        return mapped;
      }
    } catch {
      // fallback to local demo state
    }
  }
  const all = loadDemoSignups();
  return all[key] || {};
}

export async function saveChallengeSignup(userId, subjectKey, eventKey, signedUp, completedActivities) {
  const key = subjectKey || userId || 'hh_ka_01';
  if (isSupabaseConfigured && userId) {
    try {
      const { error } = await supabase
        .from('challenge_signups')
        .upsert(
          {
            user_id: userId,
            event_key: eventKey,
            signed_up: Boolean(signedUp),
            completed_activities: completedActivities,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,event_key' }
        );
      if (!error) return { ok: true };
    } catch {
      // fallback to local demo state
    }
  }

  const all = loadDemoSignups();
  if (!all[key]) all[key] = {};
  all[key][eventKey] = {
    signed_up: Boolean(signedUp),
    completed_activities: [...completedActivities],
  };
  saveDemoSignups(all);
  return { ok: true };
}
