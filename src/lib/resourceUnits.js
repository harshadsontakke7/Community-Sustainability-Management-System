/**
 * State-grouped utility bill rules and canonical metric conversion.
 * Ported from Community-Sustainability-Management-System (units.py).
 */

export const MONTHLY_ELECTRICITY_STATES = ['KA', 'MH', 'DL'];
export const BIMONTHLY_ELECTRICITY_STATES = ['TN', 'KL'];

export const STATE_NAMES = {
  KA: 'Karnataka',
  MH: 'Maharashtra',
  DL: 'Delhi',
  TN: 'Tamil Nadu',
  KL: 'Kerala',
};

export const CANONICAL_UNITS = {
  electricity: 'kWh',
  water: 'kL',
};

export const UNIT_TO_CANONICAL = {
  electricity: {
    Units: 1.0,
    kWh: 1.0,
    kVAh: 0.95,
  },
  water: {
    kL: 1.0,
    m3: 1.0,
    Liters: 0.001,
  },
};

export const SOURCE_TAGS = {
  electricity: [
    { value: 'grid', label: 'Grid Supply' },
    { value: 'dg_backup', label: 'DG Backup' },
    { value: 'solar', label: 'Solar / Net Meter' },
  ],
  water: [
    { value: 'municipal', label: 'Municipal Supply' },
    { value: 'tanker', label: 'Water Tanker' },
    { value: 'borewell', label: 'Borewell' },
  ],
};

/**
 * Return { billUnit, billingCycle, sanityCapStd } using State-grouped rules.
 */
export function getStateBillConfig(stateCode, resourceType) {
  const state = (stateCode || '').trim().toUpperCase();

  if (resourceType === 'electricity') {
    if (BIMONTHLY_ELECTRICITY_STATES.includes(state)) {
      return { billUnit: 'Units', billingCycle: 'bimonthly', sanityCapStd: 3500.0 };
    }
    if (state === 'DL') {
      return { billUnit: 'kWh', billingCycle: 'monthly', sanityCapStd: 3500.0 };
    }
    if (MONTHLY_ELECTRICITY_STATES.includes(state)) {
      return { billUnit: 'Units', billingCycle: 'monthly', sanityCapStd: 3500.0 };
    }
    return { billUnit: 'kWh', billingCycle: 'monthly', sanityCapStd: 3500.0 };
  }

  if (resourceType === 'water') {
    if (state === 'TN') {
      return { billUnit: 'Liters', billingCycle: 'monthly', sanityCapStd: 250.0 };
    }
    if (state === 'MH') {
      return { billUnit: 'm3', billingCycle: 'monthly', sanityCapStd: 250.0 };
    }
    return { billUnit: 'kL', billingCycle: 'monthly', sanityCapStd: 250.0 };
  }

  return { billUnit: '', billingCycle: 'monthly', sanityCapStd: 0.0 };
}

/**
 * Convert a State bill value into canonical kWh or kL.
 * Returns { stdValue, stdUnit, warning }.
 */
export function convertToCanonical(stateCode, resourceType, rawValue, billUnit = null) {
  if (!(resourceType in CANONICAL_UNITS)) {
    return { stdValue: null, stdUnit: '', warning: `Unsupported resource type: ${resourceType}` };
  }

  const stdUnit = CANONICAL_UNITS[resourceType];
  const { billUnit: defaultUnit } = getStateBillConfig(stateCode, resourceType);
  const effectiveUnit = billUnit || defaultUnit;

  const unitMap = UNIT_TO_CANONICAL[resourceType];
  if (!(effectiveUnit in unitMap)) {
    return {
      stdValue: null,
      stdUnit,
      warning: `Unsupported unit '${effectiveUnit}' for ${resourceType}.`,
    };
  }

  let warning = null;
  const state = (stateCode || '').trim().toUpperCase();
  if (state in STATE_NAMES && effectiveUnit !== defaultUnit) {
    warning = `Bill unit '${effectiveUnit}' differs from ${state} standard '${defaultUnit}'.`;
  }

  const converted = Math.round(rawValue * unitMap[effectiveUnit] * 1000) / 1000;
  return { stdValue: converted, stdUnit, warning };
}

/**
 * Convert a canonical limit (kWh / kL) back to the State's native bill unit for display/input.
 */
export function limitToBillUnit(monthlyLimitStd, resourceType, stateBillUnit) {
  if (monthlyLimitStd == null) return null;
  const factor = UNIT_TO_CANONICAL[resourceType]?.[stateBillUnit] ?? 1.0;
  if (factor <= 0) return monthlyLimitStd;
  return Math.round((monthlyLimitStd / factor) * 100) / 100;
}
