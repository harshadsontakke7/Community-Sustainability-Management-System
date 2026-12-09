/**
 * KISS Sustainability Challenges & JSON ID Card processor.
 * Reads events & tier rules from eventsCatalog.json, evaluates host-app signups
 * with predefined point rules, and outputs a JSON ID card without generating
 * any ID numbers.
 */

import catalog from '../data/eventsCatalog.json';

export function getAvailableEvents() {
  return Array.isArray(catalog) ? catalog : catalog.events || [];
}

export function getTierRules() {
  return (!Array.isArray(catalog) && catalog.tier_rules) || [
    { min_points: 150, tier: 'Champion' },
    { min_points: 60, tier: 'Contributor' },
    { min_points: 1, tier: 'Starter' },
    { min_points: 0, tier: 'Observer' },
  ];
}

function tierForPoints(totalPoints, tierRules) {
  const sorted = [...tierRules].sort((a, b) => Number(b.min_points) - Number(a.min_points));
  for (const rule of sorted) {
    if (totalPoints >= Number(rule.min_points)) return String(rule.tier);
  }
  return 'Observer';
}

function computeRank(userPoints, userName, communityLeaderboard = []) {
  const entries = (communityLeaderboard || [])
    .filter((item) => item && item.name && item.points !== undefined)
    .map((item) => ({ name: String(item.name), points: Number(item.points), is_current_user: false }))
    .filter((item) => item.name !== userName);

  entries.push({ name: userName, points: userPoints, is_current_user: true });
  entries.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));

  let userRank = 1;
  const topRankings = [];
  entries.forEach((entry, index) => {
    const rank = index + 1;
    if (entry.is_current_user) userRank = rank;
    if (rank <= 5) {
      topRankings.push({
        rank,
        name: entry.name,
        points: entry.points,
        is_current_user: entry.is_current_user,
      });
    }
  });

  return {
    userRank,
    totalParticipants: entries.length,
    topRankings,
  };
}

/**
 * Build the JSON ID card payload from host-supplied user info and signups.
 * Does NOT generate any card/user ID numbers.
 */
export function buildChallengeIdCard({
  userInfo = {},
  appSignups = {},
  communityLeaderboard = [],
  events = null,
}) {
  const eventList = events || getAvailableEvents();
  const tierRules = getTierRules();

  let totalPoints = 0;
  let signedUpCount = 0;

  const eventEntries = eventList.map((event) => {
    const key = event.event_key;
    const rawSignup = appSignups[key] ?? false;
    const signedUp = typeof rawSignup === 'object' && rawSignup !== null
      ? Boolean(rawSignup.signed_up)
      : Boolean(rawSignup);
    const completedKeys = typeof rawSignup === 'object' && rawSignup !== null
      ? Array.isArray(rawSignup.completed_activities) ? rawSignup.completed_activities : []
      : [];

    const rules = event.activity_rules || {};
    const maxPossiblePoints = Object.values(rules).reduce((sum, r) => sum + Number(r.points || 0), 0);

    const awardedActivities = [];
    let eventPoints = 0;
    if (signedUp) {
      signedUpCount += 1;
      const seen = new Set();
      for (const actKey of completedKeys) {
        if (rules[actKey] && !seen.has(actKey)) {
          seen.add(actKey);
          const pts = Number(rules[actKey].points || 0);
          eventPoints += pts;
          awardedActivities.push({
            activity_key: actKey,
            label: rules[actKey].label,
            points: pts,
          });
        }
      }
    }

    totalPoints += eventPoints;
    const goal = Math.max(Number(event.community_goal_points || 0), 1);
    const current = Number(event.community_current_points || 0);
    const progressPct = Math.round(Math.min((current / goal) * 100.0, 100.0) * 10) / 10;

    return {
      event_key: key,
      title: event.title,
      category: event.category,
      summary: event.summary,
      status: event.status || 'active',
      end_date: event.end_date || null,
      signed_up: signedUp,
      points_earned: eventPoints,
      max_possible_points: maxPossiblePoints,
      completed_activities: awardedActivities,
      available_activities: Object.entries(rules).map(([k, v]) => ({
        activity_key: k,
        label: v.label,
        points: v.points,
      })),
      community_progress: {
        current_points: current,
        goal_points: goal,
        progress_pct: progressPct,
      },
    };
  });

  const displayName = String(userInfo.display_name || userInfo.full_name || userInfo.name || 'User');
  const ranking = computeRank(totalPoints, displayName, communityLeaderboard);

  const cardIdentity = Object.fromEntries(
    Object.entries(userInfo).filter(([, val]) => val !== undefined && val !== null && val !== '')
  );

  return {
    card_type: 'sustainability_challenge_id_card',
    user: cardIdentity,
    summary: {
      signed_up_events_count: signedUpCount,
      available_events_count: eventList.length,
      total_points: totalPoints,
      tier: tierForPoints(totalPoints, tierRules),
      community_rank: ranking.userRank,
      total_participants: ranking.totalParticipants,
    },
    events: eventEntries,
    community_rankings: ranking.topRankings,
  };
}
