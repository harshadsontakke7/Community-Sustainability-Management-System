import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Award, CheckCircle2, Download, FileJson, Leaf, Trophy, Users } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Card from '../../components/ui/Card';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Spinner from '../../components/ui/Spinner';
import { useAuth } from '../../context/AuthContext';
import { buildChallengeIdCard } from '../../lib/challengeProcessor';
import {
  SAMPLE_LEADERBOARD,
  getChallengeSignups,
  saveChallengeSignup,
} from '../../lib/challengeService';
import { listEntities } from '../../lib/resourceService';

const CATEGORY_TONES = {
  plastic: 'amber',
  electricity: 'blue',
  water: 'green',
};

export default function ChallengesPage() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [entities, setEntities] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [signups, setSignups] = useState({});
  const [showJson, setShowJson] = useState(false);

  const selectedEntity = useMemo(
    () => entities.find((e) => e.id === selectedId) || null,
    [entities, selectedId]
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const { entities: list } = await listEntities(user?.id);
        if (!active) return;
        setEntities(list);
        const firstId = list[0]?.id || 'hh_ka_01';
        setSelectedId((prev) => (list.some((e) => e.id === prev) ? prev : firstId));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    async function loadSignups() {
      const subjectKey = selectedEntity?.id || 'hh_ka_01';
      const data = await getChallengeSignups(user?.id, subjectKey);
      if (active) setSignups(data || {});
    }
    loadSignups();
    return () => {
      active = false;
    };
  }, [user?.id, selectedEntity?.id]);

  const idCard = useMemo(() => {
    const userInfo = {
      user_id: user?.id,
      entity_id: selectedEntity?.id,
      display_name: profile?.full_name || selectedEntity?.display_name || user?.email || 'Member',
      role: profile?.role,
      community: profile?.community,
      state_code: selectedEntity?.state_code,
    };
    return buildChallengeIdCard({
      userInfo,
      appSignups: signups,
      communityLeaderboard: SAMPLE_LEADERBOARD,
    });
  }, [user?.id, user?.email, profile?.full_name, profile?.role, profile?.community, selectedEntity, signups]);

  async function handleToggleSignup(eventKey) {
    const cur = signups[eventKey] || { signed_up: false, completed_activities: [] };
    const nextSigned = !cur.signed_up;
    const nextCompleted = nextSigned ? cur.completed_activities || [] : [];
    const nextSignups = {
      ...signups,
      [eventKey]: { signed_up: nextSigned, completed_activities: nextCompleted },
    };
    setSignups(nextSignups);
    await saveChallengeSignup(user?.id, selectedEntity?.id, eventKey, nextSigned, nextCompleted);
    toast.success(nextSigned ? 'Joined challenge!' : 'Left challenge.');
  }

  async function handleToggleActivity(eventKey, activityKey) {
    const cur = signups[eventKey] || { signed_up: true, completed_activities: [] };
    if (!cur.signed_up) return;
    const existing = Array.isArray(cur.completed_activities) ? cur.completed_activities : [];
    const nextCompleted = existing.includes(activityKey)
      ? existing.filter((k) => k !== activityKey)
      : [...existing, activityKey];

    const nextSignups = {
      ...signups,
      [eventKey]: { signed_up: true, completed_activities: nextCompleted },
    };
    setSignups(nextSignups);
    await saveChallengeSignup(user?.id, selectedEntity?.id, eventKey, true, nextCompleted);
  }

  function handleDownloadIdCard() {
    const blob = new Blob([JSON.stringify(idCard, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedEntity?.id || 'challenge'}_id_card.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Downloaded JSON ID card.');
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Sustainability Challenges"
        subtitle="Join community drives, log completed activities with predefined point rules, and export your JSON ID card."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" icon={FileJson} onClick={() => setShowJson((v) => !v)}>
              {showJson ? 'Hide JSON' : 'Inspect JSON'}
            </Button>
            <Button size="sm" icon={Download} onClick={handleDownloadIdCard}>
              Export ID Card
            </Button>
          </div>
        }
      />

      {entities.length > 1 && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            Active Property
          </label>
          <select
            className="input w-auto min-w-[240px]"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {entities.map((ent) => (
              <option key={ent.id} value={ent.id}>
                {ent.display_name} ({ent.state_code})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Challenges Joined"
          value={`${idCard.summary.signed_up_events_count} / ${idCard.summary.available_events_count}`}
          icon={Leaf}
          note="From persistent events catalog"
        />
        <StatCard
          label="Points Earned"
          value={idCard.summary.total_points}
          icon={Award}
          note="Awarded by predefined rules"
        />
        <StatCard
          label="Badge Tier"
          value={idCard.summary.tier}
          icon={CheckCircle2}
          note="Observer → Starter → Contributor → Champion"
        />
        <StatCard
          label="Community Rank"
          value={`#${idCard.summary.community_rank} / ${idCard.summary.total_participants}`}
          icon={Trophy}
          note="Live cohort standings"
        />
      </div>

      {showJson && (
        <Card
          className="mt-6"
          title="Generated JSON ID Card"
          description="Host-supplied identity fields only — no ID numbers are generated."
        >
          <pre className="max-h-72 overflow-auto rounded-xl bg-gray-950 p-4 text-xs text-emerald-300">
            {JSON.stringify(idCard, null, 2)}
          </pre>
        </Card>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {idCard.events.map((ev) => (
            <Card
              key={ev.event_key}
              title={ev.title}
              description={`${ev.category.toUpperCase()} • Ends ${ev.end_date}`}
              action={
                <div className="flex items-center gap-2">
                  <Badge tone={CATEGORY_TONES[ev.category] || 'neutral'}>{ev.category}</Badge>
                  <Button
                    size="sm"
                    variant={ev.signed_up ? 'outline' : 'primary'}
                    onClick={() => handleToggleSignup(ev.event_key)}
                  >
                    {ev.signed_up ? 'Signed Up' : 'Join Challenge'}
                  </Button>
                </div>
              }
            >
              <p className="text-sm text-ink-soft">{ev.summary}</p>

              <div className="mt-4 rounded-xl border border-line bg-canvas p-3">
                <div className="flex items-center justify-between text-xs text-ink-soft">
                  <span>Community Progress</span>
                  <span className="font-semibold text-ink">
                    {ev.community_progress.current_points} / {ev.community_progress.goal_points} pts (
                    {ev.community_progress.progress_pct}%)
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                  <div
                    className="h-full rounded-full bg-forest-600 transition-all duration-300"
                    style={{ width: `${ev.community_progress.progress_pct}%` }}
                  />
                </div>
              </div>

              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between text-xs font-medium text-ink-muted">
                  <span>{ev.signed_up ? 'Completed Activities' : 'Predefined Activity Rules'}</span>
                  <span className="font-semibold text-ink">
                    {ev.points_earned} / {ev.max_possible_points} pts
                  </span>
                </div>
                <div className="space-y-2">
                  {ev.available_activities.map((act) => {
                    const checked = ev.completed_activities.some((c) => c.activity_key === act.activity_key);
                    return (
                      <label
                        key={act.activity_key}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-sm ${
                          ev.signed_up
                            ? 'cursor-pointer border-line bg-white hover:bg-canvas'
                            : 'cursor-not-allowed border-line/60 bg-canvas/60 text-ink-muted'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-line text-forest-600 focus:ring-forest-600"
                            checked={checked}
                            disabled={!ev.signed_up}
                            onChange={() => handleToggleActivity(ev.event_key, act.activity_key)}
                          />
                          <span>{act.label}</span>
                        </span>
                        <Badge tone={checked ? 'green' : 'neutral'}>+{act.points} pts</Badge>
                      </label>
                    );
                  })}
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card title="Community Rankings" description="Top participating households" className="h-fit">
          <div className="space-y-2">
            {idCard.community_rankings.map((row) => (
              <div
                key={`${row.rank}-${row.name}`}
                className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm ${
                  row.is_current_user ? 'border-forest-500 bg-mint/40 font-semibold' : 'border-line bg-canvas'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-bold text-ink shadow-sm">
                    #{row.rank}
                  </span>
                  <span className="text-ink">{row.name}</span>
                </span>
                <span className="text-forest-700">{row.points} pts</span>
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-muted">
            <Users className="h-3.5 w-3.5" />
            Rankings update immediately as activities are logged.
          </p>
        </Card>
      </div>
    </>
  );
}
