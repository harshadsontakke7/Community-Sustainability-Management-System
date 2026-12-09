import Badge from '../ui/Badge';

const STATUS_META = {
  normal: { label: 'Within limit', tone: 'green', bar: 'bg-forest-600' },
  warning: { label: 'Near limit', tone: 'amber', bar: 'bg-amber-500' },
  exceeded: { label: 'Limit exceeded', tone: 'red', bar: 'bg-red-600' },
  no_limit: { label: 'No limit set', tone: 'blue', bar: 'bg-sky-500' },
  empty: { label: 'No readings', tone: 'neutral', bar: 'bg-gray-300' },
  error: { label: 'Error', tone: 'red', bar: 'bg-red-500' },
};

export default function ResourceProgressGauge({ report }) {
  const meta = STATUS_META[report.status] || STATUS_META.empty;
  const pct = report.limitUsagePct ?? 0;
  const fillPct = Math.min(Math.max(pct, 0), 100);
  const warnPos = Math.round((report.warningRatio ?? 0.8) * 100);

  return (
    <div className="rounded-xl border border-line bg-canvas p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Monthly Limit Progress
          </span>
          <Badge tone={meta.tone}>{meta.label}</Badge>
        </div>
        {report.monthlyLimitStd ? (
          <span className="text-sm font-semibold text-ink">
            {report.latestStdValue !== null ? `${report.latestStdValue.toFixed(1)}` : '—'} /{' '}
            {report.monthlyLimitStd.toFixed(1)} {report.stdUnit}
            {report.limitUsagePct !== null && (
              <span className="ml-1.5 text-xs font-medium text-ink-soft">({report.limitUsagePct}%)</span>
            )}
          </span>
        ) : (
          <span className="text-xs text-ink-muted">Set a monthly limit below to track usage</span>
        )}
      </div>

      <div className="relative mt-3 h-3 w-full overflow-hidden rounded-full bg-gray-200/80">
        <div
          className={`h-full rounded-full transition-all duration-500 ${meta.bar}`}
          style={{ width: `${report.monthlyLimitStd ? fillPct : 0}%` }}
        />
        {report.monthlyLimitStd && warnPos > 0 && warnPos < 100 && (
          <div
            className="absolute inset-y-0 w-0.5 bg-ink/30"
            style={{ left: `${warnPos}%` }}
            title={`Warning threshold (${warnPos}%)`}
          />
        )}
      </div>

      {report.status === 'exceeded' && report.overageStd > 0 && (
        <p className="mt-2 text-xs font-medium text-red-700">
          Exceeded monthly limit by {report.overageStd.toFixed(1)} {report.stdUnit} in {report.latestMonth}.
        </p>
      )}
    </div>
  );
}
