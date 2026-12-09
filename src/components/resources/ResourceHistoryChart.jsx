import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const STATUS_BAR_COLORS = {
  normal: '#176B3A',
  warning: '#D97706',
  exceeded: '#DC2626',
  no_limit: '#0284C7',
  empty: '#94A3B8',
  error: '#DC2626',
};

function CustomTooltip({ active, payload, stdUnit }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-card">
      <p className="font-semibold text-ink">{d.billingMonth}</p>
      {d.stdValue !== null ? (
        <>
          <p className="mt-1 text-ink-soft">
            Standardized:{' '}
            <span className="font-semibold text-ink">
              {d.stdValue} {stdUnit}
            </span>
          </p>
          {d.rawValue !== null && (
            <p className="text-ink-muted">
              Billed: {d.rawValue} {d.rawUnit}
              {d.isProrated ? ' (bi-monthly split)' : ''}
            </p>
          )}
        </>
      ) : (
        <p className="mt-1 text-ink-muted">No bill recorded</p>
      )}
    </div>
  );
}

export default function ResourceHistoryChart({ report }) {
  if (!report.bars.length || report.status === 'error') {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-line bg-canvas p-6 text-center text-sm text-ink-muted">
        {report.warnings[0] || `No ${report.resourceType} bills available for this 12-month window.`}
      </div>
    );
  }

  const latestColor = STATUS_BAR_COLORS[report.status] || '#176B3A';

  return (
    <div className="space-y-3">
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={report.bars} margin={{ top: 14, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#E3EAE4" strokeDasharray="3 3" />
            <XAxis
              dataKey="shortLabel"
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#7A857B', fontSize: 12 }}
            />
            <YAxis
              domain={[0, report.yMax]}
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#7A857B', fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: '#F1F8F3' }}
              content={<CustomTooltip stdUnit={report.stdUnit} />}
            />

            {report.monthlyLimitStd > 0 && (
              <ReferenceLine
                y={report.monthlyLimitStd}
                stroke="#DC2626"
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{
                  value: `Limit ${report.monthlyLimitStd}`,
                  position: 'insideTopRight',
                  fill: '#DC2626',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              />
            )}

            {report.cohortAvgStd > 0 && (
              <ReferenceLine
                y={report.cohortAvgStd}
                stroke="#0284C7"
                strokeDasharray="3 3"
                strokeWidth={1.5}
                label={{
                  value: `Cohort Avg ${report.cohortAvgStd}`,
                  position: 'insideTopLeft',
                  fill: '#0284C7',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              />
            )}

            <Bar dataKey="stdValue" radius={[6, 6, 0, 0]} maxBarSize={32}>
              {report.bars.map((entry) => {
                let fill = '#CBD5E1';
                let fillOpacity = 0.85;
                if (entry.isLatest) {
                  fill = latestColor;
                  fillOpacity = 1;
                } else if (entry.isProrated) {
                  fill = '#94A3B8';
                  fillOpacity = 0.65;
                }
                return (
                  <Cell
                    key={entry.billingMonth}
                    fill={fill}
                    fillOpacity={fillOpacity}
                  />
                );
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: latestColor }} />
          Latest month
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
          Prior months
        </span>
        {report.stateBillingCycle === 'bimonthly' && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-400/65" />
            Bi-monthly 50/50 split
          </span>
        )}
        {report.monthlyLimitStd > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-red-600" />
            Monthly limit
          </span>
        )}
        {report.cohortAvgStd > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-sky-600" />
            Cohort average
          </span>
        )}
      </div>
    </div>
  );
}
