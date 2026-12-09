/**
 * State-grouped processor for monthly/bi-monthly utility bills.
 * Ported from Community-Sustainability-Management-System (processor.py).
 */

import {
  BIMONTHLY_ELECTRICITY_STATES,
  CANONICAL_UNITS,
  STATE_NAMES,
  convertToCanonical,
  getStateBillConfig,
} from './resourceUnits';

export const MIN_COHORT_SIZE = 5;

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseMonth(value) {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

export function lastNMonths(refMonth, n = 12) {
  const dt = parseMonth(refMonth);
  if (!dt) return [];
  let { year, month } = dt;
  const result = [];
  for (let i = 0; i < n; i += 1) {
    result.push(`${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  result.reverse();
  return result;
}

export function prevMonth(billingMonth) {
  const dt = parseMonth(billingMonth);
  if (!dt) return billingMonth;
  if (dt.month === 1) {
    return `${String(dt.year - 1).padStart(4, '0')}-12`;
  }
  return `${String(dt.year).padStart(4, '0')}-${String(dt.month - 1).padStart(2, '0')}`;
}

export function shortMonthLabel(billingMonth) {
  const dt = parseMonth(billingMonth);
  if (!dt) return billingMonth;
  return MONTH_NAMES[dt.month - 1] || billingMonth;
}

export function resolveRefMonth(bills, explicitRef = null) {
  if (explicitRef) return explicitRef;
  const validMonths = (bills || [])
    .map((b) => b.billing_month)
    .filter((m) => parseMonth(m) !== null);
  if (validMonths.length === 0) return null;
  return validMonths.reduce((max, cur) => (cur > max ? cur : max), validMonths[0]);
}

function evaluateSocietyPrompt(entity, resourceType, bills) {
  if (!entity?.is_gated_society) return null;
  if (entity.entity_type === 'household') {
    if (!bills.length || bills.some((b) => b.is_individual_meter === false)) {
      return `Gated society action required: please provide individual household ${resourceType} usage from the flat's sub-meter.`;
    }
  } else if (entity.entity_type === 'building') {
    return `Building common-area meter only — keep individual flat ${resourceType} bills separate.`;
  }
  return null;
}

function processBillsByState(entity, stateCode, resourceType, bills, sanityCap) {
  const stdByMonth = {};
  const rawByMonth = {};
  const proratedMonths = new Set();
  const warnings = [];

  for (const bill of bills) {
    if (!parseMonth(bill.billing_month)) {
      warnings.push(`Skipped invalid billing month '${bill.billing_month}'.`);
      continue;
    }

    const billedVal = Number(bill.billed_value);
    if (bill.billed_value !== null && bill.billed_value !== undefined && !Number.isFinite(billedVal)) {
      throw new Error('Invalid non-finite reading encountered.');
    }

    if (bill.billed_value === null || bill.billed_value === undefined || billedVal < 0) {
      warnings.push(`Skipped invalid ${bill.billing_month} bill (${bill.billed_value}).`);
      continue;
    }

    const { stdValue, warning: convWarn } = convertToCanonical(
      stateCode,
      resourceType,
      billedVal,
      bill.bill_unit
    );

    if (stdValue === null) {
      if (convWarn) warnings.push(convWarn);
      continue;
    }
    if (convWarn && !warnings.includes(convWarn)) {
      warnings.push(convWarn);
    }

    let monthlyCheck = stdValue;
    if (resourceType === 'electricity' && BIMONTHLY_ELECTRICITY_STATES.includes(stateCode)) {
      const halfStd = Math.round((stdValue / 2.0) * 100) / 100;
      rawByMonth[bill.billing_month] = Math.round(((rawByMonth[bill.billing_month] || 0) + billedVal) * 100) / 100;
      for (const targetM of [prevMonth(bill.billing_month), bill.billing_month]) {
        stdByMonth[targetM] = Math.round(((stdByMonth[targetM] || 0) + halfStd) * 100) / 100;
        proratedMonths.add(targetM);
      }
      monthlyCheck = halfStd;
    } else {
      stdByMonth[bill.billing_month] = Math.round(((stdByMonth[bill.billing_month] || 0) + stdValue) * 100) / 100;
      rawByMonth[bill.billing_month] = Math.round(((rawByMonth[bill.billing_month] || 0) + billedVal) * 100) / 100;
    }

    if (monthlyCheck > sanityCap) {
      warnings.push(
        `${bill.billing_month} reading (${monthlyCheck.toFixed(1)}) exceeds typical ${entity.entity_type} cap (${sanityCap.toFixed(0)}); verify bill units vs. ₹ amount.`
      );
    }
  }

  return { stdByMonth, rawByMonth, proratedMonths, warnings };
}

/**
 * Run the State-grouped pipeline on DB bills for one entity and resource.
 */
export function processResourceBills({
  entity,
  resourceType,
  bills = [],
  limitSetting = null,
  cohortAvg = null,
  refMonth = null,
}) {
  const stdUnit = CANONICAL_UNITS[resourceType] || '';
  if (!entity) {
    return {
      entity: { id: 'unknown', display_name: 'Unknown', entity_type: 'household', state_code: 'KA', is_gated_society: false },
      resourceType,
      stdUnit,
      stateBillUnit: stdUnit,
      stateBillingCycle: 'monthly',
      status: 'error',
      bars: [],
      latestMonth: null,
      latestStdValue: null,
      latestRawValue: null,
      monthlyLimitStd: null,
      warningRatio: 0.8,
      limitUsagePct: null,
      overageStd: 0,
      cohortAvgStd: null,
      cohortUserCount: 0,
      cohortStatus: 'unavailable',
      vsCohortPct: null,
      trendNote: null,
      societyPrompt: null,
      warnings: ['Entity not found.'],
      yMax: 100,
    };
  }

  const stateCode = (entity.state_code || 'KA').trim().toUpperCase();
  const { billUnit, billingCycle: stateCycle, sanityCapStd: baseCap } = getStateBillConfig(stateCode, resourceType);
  const sanityCap = entity.entity_type === 'building' ? baseCap * 50.0 : baseCap;

  const warnings = [];
  if (!(stateCode in STATE_NAMES)) {
    warnings.push(`State '${entity.state_code}' is not in the 5-State preset; using ${stdUnit}.`);
  }

  const societyPrompt = evaluateSocietyPrompt(entity, resourceType, bills);

  let processed;
  let monthlyLimit = limitSetting?.monthly_limit_std ?? null;
  try {
    processed = processBillsByState(entity, stateCode, resourceType, bills, sanityCap);
    warnings.push(...processed.warnings);

    if (monthlyLimit !== null && monthlyLimit !== undefined) {
      monthlyLimit = Number(monthlyLimit);
      if (!Number.isFinite(monthlyLimit)) {
        throw new Error('Invalid monthly limit.');
      }
    }
  } catch (err) {
    return {
      entity,
      resourceType,
      stdUnit,
      stateBillUnit: billUnit,
      stateBillingCycle: stateCycle,
      status: 'error',
      bars: [],
      latestMonth: null,
      latestStdValue: null,
      latestRawValue: null,
      monthlyLimitStd: null,
      warningRatio: 0.8,
      limitUsagePct: null,
      overageStd: 0,
      cohortAvgStd: null,
      cohortUserCount: 0,
      cohortStatus: 'unavailable',
      vsCohortPct: null,
      trendNote: null,
      societyPrompt,
      warnings: [err.message || 'Processing error'],
      yMax: 100,
    };
  }

  const { stdByMonth, rawByMonth, proratedMonths } = processed;
  const allMonths = Object.keys(stdByMonth).sort();
  const fallbackRef = allMonths.length ? allMonths[allMonths.length - 1] : '2026-12';

  let effectiveRef;
  if (!refMonth) {
    effectiveRef = fallbackRef;
  } else if (!parseMonth(refMonth)) {
    warnings.push(`Invalid reference month '${refMonth}'; defaulting to latest data.`);
    effectiveRef = fallbackRef;
  } else {
    effectiveRef = refMonth;
  }

  const windowMonths = lastNMonths(effectiveRef, 12);
  const populatedMonths = windowMonths.filter((m) => m in stdByMonth);

  if (allMonths.length && !populatedMonths.length) {
    warnings.push(`Bills exist (latest ${allMonths[allMonths.length - 1]}), outside the 12-month window ending ${effectiveRef}.`);
  }

  const latestMonth = populatedMonths.length ? populatedMonths[populatedMonths.length - 1] : null;
  const bars = windowMonths.map((m) => ({
    billingMonth: m,
    shortLabel: shortMonthLabel(m),
    stdValue: m in stdByMonth ? stdByMonth[m] : null,
    rawValue: m in rawByMonth ? rawByMonth[m] : null,
    rawUnit: billUnit,
    isLatest: m === latestMonth,
    isProrated: proratedMonths.has(m),
  }));

  const latestStd = latestMonth ? stdByMonth[latestMonth] : null;
  const latestRaw = latestMonth ? rawByMonth[latestMonth] : null;
  const warningRatio = limitSetting?.warning_ratio ?? 0.8;

  let limitPct = null;
  let overageStd = 0;
  let status;
  if (latestStd === null || latestStd === undefined) {
    status = 'empty';
  } else if (monthlyLimit === null || monthlyLimit === undefined || monthlyLimit <= 0) {
    status = 'no_limit';
  } else {
    const ratio = latestStd / monthlyLimit;
    limitPct = Math.round(ratio * 1000) / 10;
    if (ratio < warningRatio) {
      status = 'normal';
    } else if (ratio <= 1.0) {
      status = 'warning';
    } else {
      status = 'exceeded';
      overageStd = Math.round((latestStd - monthlyLimit) * 100) / 100;
    }
  }

  let trendNote = null;
  if (populatedMonths.length >= 3 && latestStd !== null) {
    const priorTwo = populatedMonths.slice(-3, -1).map((m) => stdByMonth[m]);
    const priorAvg = priorTwo.reduce((acc, v) => acc + v, 0) / priorTwo.length;
    if (priorAvg > 0) {
      const deltaPct = ((latestStd - priorAvg) / priorAvg) * 100.0;
      if (deltaPct >= 10.0) {
        trendNote = `Up ${deltaPct.toFixed(0)}% vs. prior 2-month avg (${priorAvg.toFixed(1)} ${stdUnit}).`;
      } else if (deltaPct <= -10.0) {
        trendNote = `Down ${Math.abs(deltaPct).toFixed(0)}% vs. prior 2-month avg (${priorAvg.toFixed(1)} ${stdUnit}).`;
      }
    }
  }

  let cohortAvgStd = null;
  let cohortUserCount = 0;
  let cohortStatus = 'unavailable';
  let vsCohortPct = null;

  if (cohortAvg) {
    cohortUserCount = cohortAvg.user_count || 0;
    if (cohortUserCount < MIN_COHORT_SIZE) {
      cohortStatus = 'insufficient_data';
    } else if (Number.isFinite(cohortAvg.avg_std_value) && cohortAvg.avg_std_value >= 0) {
      cohortStatus = 'ok';
      cohortAvgStd = cohortAvg.avg_std_value;
      if (latestStd !== null && cohortAvgStd > 0) {
        vsCohortPct = Math.round(((latestStd - cohortAvgStd) / cohortAvgStd) * 1000) / 10;
      }
    }
  }

  const candidates = bars.map((b) => b.stdValue).filter((v) => v !== null);
  if (monthlyLimit && monthlyLimit > 0) candidates.push(monthlyLimit);
  if (cohortAvgStd && cohortAvgStd > 0) candidates.push(cohortAvgStd);
  const maxCandidate = candidates.length ? Math.max(...candidates) : 10.0;
  const yMax = Math.round(maxCandidate * 1.24 * 100) / 100;

  return {
    entity,
    resourceType,
    stdUnit,
    stateBillUnit: billUnit,
    stateBillingCycle: stateCycle,
    status,
    bars,
    latestMonth,
    latestStdValue: latestStd,
    latestRawValue: latestRaw,
    monthlyLimitStd: monthlyLimit,
    warningRatio,
    limitUsagePct: limitPct,
    overageStd,
    cohortAvgStd,
    cohortUserCount,
    cohortStatus,
    vsCohortPct,
    trendNote,
    societyPrompt,
    warnings,
    yMax,
  };
}
