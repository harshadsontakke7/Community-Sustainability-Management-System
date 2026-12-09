import Badge from '../ui/Badge';
import { WASTE_STATUS, WASTE_TYPES } from '../../lib/wasteService';

export const selectCls =
  'block w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink transition-colors duration-200 focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20';

export function TypeBadge({ type }) {
  const t = WASTE_TYPES[type];
  return <Badge tone={t?.tone || 'neutral'}>{t?.label || type}</Badge>;
}

export function StatusBadge({ status }) {
  const s = WASTE_STATUS[status];
  return <Badge tone={s?.tone || 'neutral'}>{s?.label || status}</Badge>;
}
