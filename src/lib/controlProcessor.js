/**
 * Latveria Resource Control System — KISS signal processor.
 * Produces pure indicating signals (water stability, energy stability, overall
 * sustainability level, and target-exceedance warnings) from current DB bills
 * and limits. Any correction to consumption records immediately updates signals.
 */

import { processResourceBills, resolveRefMonth } from './resourceProcessor';

function round1(val) {
  return Math.round(val * 10) / 10;
}

function computeRecordsDigest(bills, elecLimit, waterLimit) {
  const sortedBills = [...(bills || [])]
    .sort((a, b) => (a.billing_month || '').localeCompare(b.billing_month || '') || String(a.id).localeCompare(String(b.id)))
    .map((b) => `${b.id}:${b.resource_type}:${b.billing_month}:${b.billed_value}:${b.bill_unit}`);
  const limStr = `e=${elecLimit?.monthly_limit_std ?? 'none'}|w=${waterLimit?.monthly_limit_std ?? 'none'}`;
  const raw = `${sortedBills.join(';')}|${limStr}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function evaluateResourceStability(report) {
  const target = report.monthlyLimitStd;
  const monthlyTargetRatios = (report.bars || []).map((b) =>
    b.stdValue !== null && target > 0 ? round1((b.stdValue / target) * 100) : null
  );

  if (report.status === 'empty' || report.status === 'error' || report.latestStdValue === null) {
    return {
      resource: report.resourceType,
      signal: 'NO_DATA',
      severity: 1,
      stabilityScore: null,
      latestStdValue: report.latestStdValue,
      targetStdValue: target,
      targetRatioPct: null,
      monthlyTargetRatios,
    };
  }

  if (target === null || target <= 0) {
    return {
      resource: report.resourceType,
      signal: 'NO_TARGET',
      severity: 1,
      stabilityScore: 75.0,
      latestStdValue: report.latestStdValue,
      targetStdValue: null,
      targetRatioPct: null,
      monthlyTargetRatios,
    };
  }

  const ratioPct = round1((report.latestStdValue / target) * 100);
  const warningPct = round1((report.warningRatio ?? 0.8) * 100);
  // KISS linear score aligned to the 80% warning line: <=60% -> 100, 80% -> 80, 100% -> 60, >=160% -> 0.
  const stabilityScore = round1(Math.max(0, Math.min(100, 160 - ratioPct)));

  let signal = 'STABLE';
  let severity = 0;
  if (ratioPct > 100) {
    signal = 'UNSTABLE';
    severity = 2;
  } else if (ratioPct >= warningPct) {
    signal = 'WATCH';
    severity = 1;
  }

  return {
    resource: report.resourceType,
    signal,
    severity,
    stabilityScore,
    latestStdValue: report.latestStdValue,
    targetStdValue: target,
    targetRatioPct: ratioPct,
    monthlyTargetRatios,
  };
}

function collectWarnings(elecReport, waterReport) {
  const warnings = [];
  const pairs = [
    [elecReport, 'WARN_ELECTRICITY_OVER_TARGET', 'WARN_ELECTRICITY_NEAR_TARGET'],
    [waterReport, 'WARN_WATER_OVER_TARGET', 'WARN_WATER_NEAR_TARGET'],
  ];

  for (const [rep, overCode, nearCode] of pairs) {
    if (rep.status === 'exceeded' && rep.monthlyLimitStd > 0) {
      const excessPct = round1((rep.overageStd / rep.monthlyLimitStd) * 100);
      warnings.push({
        code: overCode,
        severity: 'critical',
        resource: rep.resourceType,
        excessStd: rep.overageStd,
        excessPct,
        detail: `${rep.resourceType === 'electricity' ? 'Electricity' : 'Water'} exceeded target by ${rep.overageStd} ${rep.stdUnit} (+${excessPct}%).`,
      });
    } else if (rep.status === 'warning') {
      warnings.push({
        code: nearCode,
        severity: 'warning',
        resource: rep.resourceType,
        excessStd: 0,
        excessPct: 0,
        detail: `${rep.resourceType === 'electricity' ? 'Electricity' : 'Water'} at ${rep.limitUsagePct}% of monthly target.`,
      });
    }
  }

  if (elecReport.status === 'exceeded' && waterReport.status === 'exceeded') {
    warnings.push({
      code: 'WARN_COMBINED_OVER_TARGET',
      severity: 'critical',
      resource: 'combined',
      excessStd: 0,
      excessPct: 0,
      detail: 'Both electricity and water usage exceed monthly targets.',
    });
  }

  return warnings;
}

/**
 * Evaluate all Latveria indicating signals directly from current entity records.
 */
export function evaluateControlSignals({
  entity,
  bills = [],
  elecLimit = null,
  waterLimit = null,
  refMonth = null,
}) {
  if (!entity) return null;

  const effectiveRef = resolveRefMonth(bills, refMonth);
  const elecReport = processResourceBills({
    entity,
    resourceType: 'electricity',
    bills: bills.filter((b) => b.resource_type === 'electricity'),
    limitSetting: elecLimit,
    refMonth: effectiveRef,
  });
  const waterReport = processResourceBills({
    entity,
    resourceType: 'water',
    bills: bills.filter((b) => b.resource_type === 'water'),
    limitSetting: waterLimit,
    refMonth: effectiveRef,
  });

  const energyStability = evaluateResourceStability(elecReport);
  const waterStability = evaluateResourceStability(waterReport);

  const scores = [energyStability.stabilityScore, waterStability.stabilityScore].filter((s) => s !== null);
  let sustainabilityScore = null;
  let sustainabilityLevel = 'UNKNOWN';
  let sustainabilitySignalCode = 'LVL_UNKNOWN';

  if (scores.length > 0) {
    sustainabilityScore = round1(scores.reduce((a, b) => a + b, 0) / scores.length);
    if (energyStability.severity === 2 && waterStability.severity === 2) {
      sustainabilityLevel = 'CRITICAL';
      sustainabilitySignalCode = 'LVL_CRITICAL';
    } else if (energyStability.severity === 2 || waterStability.severity === 2) {
      sustainabilityLevel = 'STRAINED';
      sustainabilitySignalCode = 'LVL_STRAINED';
    } else if (energyStability.severity === 1 || waterStability.severity === 1) {
      sustainabilityLevel = 'NOMINAL';
      sustainabilitySignalCode = 'LVL_NOMINAL';
    } else {
      sustainabilityLevel = 'OPTIMAL';
      sustainabilitySignalCode = 'LVL_OPTIMAL';
    }
  }

  return {
    entityId: entity.id,
    displayName: entity.display_name,
    stateCode: (entity.state_code || 'KA').trim().toUpperCase(),
    recordsDigest: computeRecordsDigest(bills, elecLimit, waterLimit),
    waterStability,
    energyStability,
    sustainabilityScore,
    sustainabilityLevel,
    sustainabilitySignalCode,
    warnings: collectWarnings(elecReport, waterReport),
    trendSeries: elecReport.bars.map((b, idx) => ({
      billingMonth: b.billingMonth,
      shortLabel: b.shortLabel,
      energyRatioPct: energyStability.monthlyTargetRatios[idx],
      waterRatioPct: waterStability.monthlyTargetRatios[idx],
    })),
    elecReport,
    waterReport,
  };
}
