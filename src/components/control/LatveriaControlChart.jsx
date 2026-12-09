import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const SIGNAL_COLORS = {
  STABLE: '#176B3A',
  OPTIMAL: '#176B3A',
  WATCH: '#D97706',
  NOMINAL: '#0284C7',
  STRAINED: '#EA580C',
  UNSTABLE: '#DC2626',
  CRITICAL: '#DC2626',
  NO_TARGET: '#64748B',
  NO_DATA: '#94A3B8',
  UNKNOWN: '#94A3B8',
};

export default function LatveriaControlChart({ signals }) {
  if (!signals) return null;

  const scoreBars = [
    {
      name: 'Energy',
      score: signals.energyStability.stabilityScore ?? 0,
      signal: signals.energyStability.signal,
    },
    {
      name: 'Water',
      score: signals.waterStability.stabilityScore ?? 0,
      signal: signals.waterStability.signal,
    },
    {
      name: 'Overall',
      score: signals.sustainabilityScore ?? 0,
      signal: signals.sustainabilityLevel,
    },
  ];

  const hasTrendData = signals.trendSeries.some(
    (pt) => pt.energyRatioPct !== null || pt.waterRatioPct !== null
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">Stability &amp; Sustainability Scores (0–100)</h3>
          <span className="text-xs font-mono text-ink-muted">rev {signals.recordsDigest}</span>
        </div>
        <div className="h-56 w-full rounded-xl border border-line bg-canvas p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={scoreBars} layout="vertical" margin={{ top: 8, right: 24, left: 8, bottom: 0 }}>
              <CartesianGrid horizontal={false} stroke="#E3EAE4" strokeDasharray="3 3" />
              <XAxis type="number" domain={[0, 100]} tick={{ fill: '#7A857B', fontSize: 12 }} />
              <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#0F172A', fontSize: 12 }} width={60} />
              <Tooltip
                formatter={(val, _name, item) => [`${val} (${item.payload.signal})`, 'Score']}
                contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }}
              />
              <ReferenceLine x={80} stroke="#64748B" strokeDasharray="4 4" label={{ value: '80 Nominal', position: 'top', fill: '#64748B', fontSize: 10 }} />
              <Bar dataKey="score" radius={[0, 8, 8, 0]} maxBarSize={28}>
                {scoreBars.map((b) => (
                  <Cell key={b.name} fill={SIGNAL_COLORS[b.signal] || '#64748B'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">12-Month Target Ratio (% of Monthly Target)</h3>
        </div>
        {!hasTrendData ? (
          <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-line bg-canvas p-6 text-center text-sm text-ink-muted">
            Set monthly targets and bills to plot target-ratio stability.
          </div>
        ) : (
          <div className="h-56 w-full rounded-xl border border-line bg-canvas p-3">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={signals.trendSeries} margin={{ top: 10, right: 14, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#E3EAE4" strokeDasharray="3 3" />
                <XAxis dataKey="shortLabel" tickLine={false} axisLine={false} tick={{ fill: '#7A857B', fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: '#7A857B', fontSize: 12 }} unit="%" />
                <Tooltip
                  formatter={(val) => (val !== null ? `${val}%` : '—')}
                  contentStyle={{ borderRadius: 12, border: '1px solid #E3EAE4', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <ReferenceLine y={100} stroke="#DC2626" strokeDasharray="5 4" label={{ value: '100% Target', position: 'insideTopRight', fill: '#DC2626', fontSize: 11 }} />
                <Line type="monotone" dataKey="energyRatioPct" name="Energy %" stroke="#EA580C" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                <Line type="monotone" dataKey="waterRatioPct" name="Water %" stroke="#0284C7" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
