/**
 * Resource Consumption Monitoring data service.
 * Uses Supabase when configured and tables exist; automatically falls back
 * to a localStorage-backed sample dataset (from db_adapter.py) so all
 * features work immediately even before running the SQL migration.
 */

import { isSupabaseConfigured, supabase } from './supabaseClient';

const STORAGE_KEY = 'verdexa_resource_demo_v1';

function buildSeedState() {
  const months = [
    '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06',
    '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12',
  ];

  const entities = [
    {
      id: 'hh_ka_01',
      display_name: 'Bengaluru Home (KA)',
      entity_type: 'household',
      state_code: 'KA',
      is_gated_society: false,
    },
    {
      id: 'soc_mh_101',
      display_name: 'Pune Gated Society Flat 402 (MH)',
      entity_type: 'household',
      state_code: 'MH',
      is_gated_society: true,
    },
    {
      id: 'bldg_dl_01',
      display_name: 'Delhi Tower A Common Meter (DL)',
      entity_type: 'building',
      state_code: 'DL',
      is_gated_society: true,
    },
    {
      id: 'hh_tn_01',
      display_name: 'Chennai Home - Bi-Monthly Elec (TN)',
      entity_type: 'household',
      state_code: 'TN',
      is_gated_society: false,
    },
    {
      id: 'hh_kl_01',
      display_name: 'Kochi Home - Bi-Monthly Elec (KL)',
      entity_type: 'household',
      state_code: 'KL',
      is_gated_society: false,
    },
  ];

  const limits = {
    'hh_ka_01:electricity': { entity_id: 'hh_ka_01', resource_type: 'electricity', monthly_limit_std: 280.0, warning_ratio: 0.8 },
    'hh_ka_01:water': { entity_id: 'hh_ka_01', resource_type: 'water', monthly_limit_std: 18.0, warning_ratio: 0.8 },
    'soc_mh_101:electricity': { entity_id: 'soc_mh_101', resource_type: 'electricity', monthly_limit_std: 320.0, warning_ratio: 0.8 },
    'soc_mh_101:water': { entity_id: 'soc_mh_101', resource_type: 'water', monthly_limit_std: 16.0, warning_ratio: 0.8 },
    'bldg_dl_01:electricity': { entity_id: 'bldg_dl_01', resource_type: 'electricity', monthly_limit_std: 9500.0, warning_ratio: 0.85 },
    'bldg_dl_01:water': { entity_id: 'bldg_dl_01', resource_type: 'water', monthly_limit_std: 420.0, warning_ratio: 0.85 },
    'hh_tn_01:electricity': { entity_id: 'hh_tn_01', resource_type: 'electricity', monthly_limit_std: 260.0, warning_ratio: 0.8 },
    'hh_tn_01:water': { entity_id: 'hh_tn_01', resource_type: 'water', monthly_limit_std: 15.0, warning_ratio: 0.8 },
    'hh_kl_01:electricity': { entity_id: 'hh_kl_01', resource_type: 'electricity', monthly_limit_std: 240.0, warning_ratio: 0.8 },
    'hh_kl_01:water': { entity_id: 'hh_kl_01', resource_type: 'water', monthly_limit_std: 14.0, warning_ratio: 0.8 },
  };

  const bills = [];

  const kaElec = [235, 220, 260, 310, 340, 295, 250, 240, 230, 255, 270, 305];
  const kaWater = [15.2, 14.8, 16.5, 19.2, 20.5, 17.0, 14.5, 14.0, 14.2, 15.8, 16.4, 17.6];
  months.forEach((m, i) => {
    bills.push({ id: `ka_e_${i}`, entity_id: 'hh_ka_01', resource_type: 'electricity', billing_month: m, billed_value: kaElec[i], bill_unit: 'Units', billing_days: 30, source_tag: 'grid', is_individual_meter: true });
    bills.push({ id: `ka_w_${i}`, entity_id: 'hh_ka_01', resource_type: 'water', billing_month: m, billed_value: kaWater[i], bill_unit: 'kL', billing_days: 30, source_tag: 'municipal', is_individual_meter: true });
  });

  const mhGrid = [245, 230, 275, 320, 355, 300, 260, 250, 245, 265, 280, 290];
  const mhDg = [18, 15, 22, 35, 42, 25, 12, 10, 14, 16, 20, 24];
  const mhWater = [13.5, 13.0, 14.8, 17.2, 18.0, 15.5, 13.8, 13.2, 13.4, 14.0, 14.9, 15.4];
  months.forEach((m, i) => {
    bills.push({ id: `mh_eg_${i}`, entity_id: 'soc_mh_101', resource_type: 'electricity', billing_month: m, billed_value: mhGrid[i], bill_unit: 'Units', billing_days: 30, source_tag: 'grid', is_individual_meter: true });
    bills.push({ id: `mh_ed_${i}`, entity_id: 'soc_mh_101', resource_type: 'electricity', billing_month: m, billed_value: mhDg[i], bill_unit: 'Units', billing_days: 30, source_tag: 'dg_backup', is_individual_meter: true });
    bills.push({ id: `mh_w_${i}`, entity_id: 'soc_mh_101', resource_type: 'water', billing_month: m, billed_value: mhWater[i], bill_unit: 'm3', billing_days: 30, source_tag: 'municipal', is_individual_meter: true });
  });

  const dlElec = [8200, 7900, 8600, 10100, 11400, 11800, 10200, 9600, 9100, 8800, 8400, 9200];
  const dlWater = [380, 365, 405, 455, 490, 470, 415, 395, 390, 385, 375, 410];
  months.forEach((m, i) => {
    bills.push({ id: `dl_e_${i}`, entity_id: 'bldg_dl_01', resource_type: 'electricity', billing_month: m, billed_value: dlElec[i], bill_unit: 'kWh', billing_days: 30, source_tag: 'grid', is_individual_meter: false });
    bills.push({ id: `dl_w_${i}`, entity_id: 'bldg_dl_01', resource_type: 'water', billing_month: m, billed_value: dlWater[i], bill_unit: 'kL', billing_days: 30, source_tag: 'municipal', is_individual_meter: false });
  });

  const biMonths = ['2026-02', '2026-04', '2026-06', '2026-08', '2026-10', '2026-12'];
  const tnElec = [460, 610, 580, 490, 470, 540];
  biMonths.forEach((m, i) => {
    bills.push({ id: `tn_e_${i}`, entity_id: 'hh_tn_01', resource_type: 'electricity', billing_month: m, billed_value: tnElec[i], bill_unit: 'Units', billing_days: 60, source_tag: 'grid', is_individual_meter: true });
  });
  const tnWater = [13200, 12800, 14500, 16200, 17100, 15000, 13400, 13100, 13500, 14000, 14600, 15800];
  months.forEach((m, i) => {
    bills.push({ id: `tn_w_${i}`, entity_id: 'hh_tn_01', resource_type: 'water', billing_month: m, billed_value: tnWater[i], bill_unit: 'Liters', billing_days: 30, source_tag: 'municipal', is_individual_meter: true });
  });

  const klElec = [420, 530, 500, 430, 440, 495];
  biMonths.forEach((m, i) => {
    bills.push({ id: `kl_e_${i}`, entity_id: 'hh_kl_01', resource_type: 'electricity', billing_month: m, billed_value: klElec[i], bill_unit: 'Units', billing_days: 60, source_tag: 'grid', is_individual_meter: true });
  });
  const klWater = [12.0, 11.8, 13.0, 14.5, 15.2, 13.0, 11.5, 11.2, 11.6, 12.2, 12.8, 13.6];
  months.forEach((m, i) => {
    bills.push({ id: `kl_w_${i}`, entity_id: 'hh_kl_01', resource_type: 'water', billing_month: m, billed_value: klWater[i], bill_unit: 'kL', billing_days: 30, source_tag: 'municipal', is_individual_meter: true });
  });

  return { entities, limits, bills };
}

function loadDemoState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  const seed = buildSeedState();
  saveDemoState(seed);
  return seed;
}

function saveDemoState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function getCohortMonthlyAverage(resourceType, entityType, stateCode, billingMonth) {
  const normState = (stateCode || 'KA').trim().toUpperCase();
  if (entityType === 'building') {
    return {
      resource_type: resourceType,
      entity_type: entityType,
      state_code: normState,
      billing_month: billingMonth,
      avg_std_value: resourceType === 'electricity' ? 9400.0 : 405.0,
      user_count: 18,
    };
  }
  const avgByState = {
    KA: [262.0, 16.0, 42],
    MH: [285.0, 14.8, 56],
    DL: [295.0, 16.5, 38],
    TN: [255.0, 14.5, 31],
    KL: [235.0, 12.9, 27],
  };
  const [elecAvg, waterAvg, count] = avgByState[normState] || [265.0, 15.0, 20];
  return {
    resource_type: resourceType,
    entity_type: entityType,
    state_code: normState,
    billing_month: billingMonth,
    avg_std_value: resourceType === 'electricity' ? elecAvg : waterAvg,
    user_count: count,
  };
}

async function trySupabase(fn) {
  if (!isSupabaseConfigured) return { ok: false };
  try {
    const res = await fn();
    if (res.error) return { ok: false, error: res.error };
    return { ok: true, data: res.data };
  } catch {
    return { ok: false };
  }
}

export async function listEntities(userId) {
  if (userId) {
    const sb = await trySupabase(() =>
      supabase.from('resource_entities').select('*').order('created_at', { ascending: true })
    );
    if (sb.ok && Array.isArray(sb.data) && sb.data.length > 0) {
      return { entities: sb.data, source: 'supabase' };
    }
  }
  const state = loadDemoState();
  return { entities: state.entities, source: 'demo' };
}

export async function createEntity(userId, payload) {
  const entity = {
    display_name: payload.display_name.trim(),
    entity_type: payload.entity_type,
    state_code: payload.state_code.trim().toUpperCase(),
    is_gated_society: Boolean(payload.is_gated_society),
  };

  if (userId) {
    const sb = await trySupabase(() =>
      supabase.from('resource_entities').insert({ ...entity, user_id: userId }).select().single()
    );
    if (sb.ok && sb.data) return { entity: sb.data, source: 'supabase' };
  }

  const state = loadDemoState();
  const created = { id: `ent_${Date.now()}`, ...entity };
  state.entities.push(created);
  saveDemoState(state);
  return { entity: created, source: 'demo' };
}

export async function listBillsForEntity(entityId) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(entityId);
  if (isUuid) {
    const sb = await trySupabase(() =>
      supabase.from('resource_bills').select('*').eq('entity_id', entityId).order('billing_month', { ascending: false })
    );
    if (sb.ok) return sb.data || [];
  }
  const state = loadDemoState();
  return state.bills.filter((b) => b.entity_id === entityId);
}

export async function addBill(userId, payload) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(payload.entity_id);
  if (userId && isUuid) {
    const sb = await trySupabase(() =>
      supabase.from('resource_bills').insert({ ...payload, user_id: userId }).select().single()
    );
    if (sb.ok && sb.data) return sb.data;
  }

  const state = loadDemoState();
  const created = { id: `bill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, ...payload };
  state.bills.push(created);
  saveDemoState(state);
  return created;
}

export async function updateBill(billId, patch) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(billId);
  if (isUuid) {
    const sb = await trySupabase(() =>
      supabase.from('resource_bills').update(patch).eq('id', billId).select().single()
    );
    if (sb.ok && sb.data) return sb.data;
  }
  const state = loadDemoState();
  let updated = null;
  state.bills = state.bills.map((b) => {
    if (b.id === billId) {
      updated = { ...b, ...patch };
      return updated;
    }
    return b;
  });
  saveDemoState(state);
  return updated;
}

export async function deleteBill(billId) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(billId);
  if (isUuid) {
    const sb = await trySupabase(() => supabase.from('resource_bills').delete().eq('id', billId));
    if (sb.ok) return;
  }
  const state = loadDemoState();
  state.bills = state.bills.filter((b) => b.id !== billId);
  saveDemoState(state);
}

export async function getUserLimit(entityId, resourceType) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(entityId);
  if (isUuid) {
    const sb = await trySupabase(() =>
      supabase
        .from('resource_limits')
        .select('*')
        .eq('entity_id', entityId)
        .eq('resource_type', resourceType)
        .maybeSingle()
    );
    if (sb.ok) return sb.data;
  }
  const state = loadDemoState();
  return state.limits[`${entityId}:${resourceType}`] || null;
}

export async function setUserLimit(userId, entityId, resourceType, monthlyLimitStd, warningRatio = 0.8) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(entityId);
  if (userId && isUuid) {
    const sb = await trySupabase(() =>
      supabase
        .from('resource_limits')
        .upsert(
          {
            entity_id: entityId,
            user_id: userId,
            resource_type: resourceType,
            monthly_limit_std: monthlyLimitStd,
            warning_ratio: warningRatio,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'entity_id,resource_type' }
        )
        .select()
        .single()
    );
    if (sb.ok && sb.data) return sb.data;
  }

  const state = loadDemoState();
  const setting = {
    entity_id: entityId,
    resource_type: resourceType,
    monthly_limit_std: monthlyLimitStd,
    warning_ratio: warningRatio,
  };
  state.limits[`${entityId}:${resourceType}`] = setting;
  saveDemoState(state);
  return setting;
}
