import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, UserX, Users as UsersIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import PageHeader from '../../components/layout/PageHeader';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import Spinner from '../../components/ui/Spinner';
import { useAuth } from '../../context/AuthContext';
import { ROLE_META } from '../../lib/constants';
import { supabase } from '../../lib/supabaseClient';

const roleTone = { admin: 'blue', collector: 'amber', resident: 'green' };

export default function Users() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) toast.error(error.message);
    else setUsers(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const update = async (id, patch, successMsg) => {
    setBusyId(id);
    const { data, error } = await supabase.from('profiles').update(patch).eq('id', id).select().single();
    setBusyId(null);
    if (error) return toast.error(error.message);
    setUsers((list) => list.map((u) => (u.id === id ? data : u)));
    toast.success(successMsg);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (roleFilter === 'all' || u.role === roleFilter) &&
        (!q || u.full_name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q))
    );
  }, [users, query, roleFilter]);

  return (
    <>
      <PageHeader title="Users" subtitle="View members, change roles and manage access." />

      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email"
              className="w-full rounded-xl border border-line bg-white py-2.5 pl-10 pr-3.5 text-sm focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20"
              aria-label="Search users"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20"
            aria-label="Filter by role"
          >
            <option value="all">All roles</option>
            {Object.entries(ROLE_META).map(([value, { label }]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="flex h-48 items-center justify-center"><Spinner /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={UsersIcon} title="No users found" description="Try a different search or role filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-canvas text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Member</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((u) => {
                  const isSelf = u.id === user?.id;
                  return (
                    <tr key={u.id} className="transition-colors hover:bg-forest-50/50">
                      <td className="px-5 py-3.5">
                        <p className="font-medium">{u.full_name || '—'}{isSelf && <span className="ml-2 text-xs text-ink-muted">(you)</span>}</p>
                        <p className="text-xs text-ink-muted">{u.email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          value={u.role}
                          disabled={isSelf || busyId === u.id}
                          onChange={(e) => update(u.id, { role: e.target.value }, 'Role updated')}
                          className={`rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm disabled:bg-canvas disabled:text-ink-muted`}
                          aria-label={`Role for ${u.full_name || u.email}`}
                        >
                          {Object.entries(ROLE_META).map(([value, { label }]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          disabled={isSelf || busyId === u.id}
                          onClick={() =>
                            update(u.id, { is_active: !u.is_active }, u.is_active ? 'User deactivated' : 'User reactivated')
                          }
                          className="disabled:cursor-not-allowed"
                          title={isSelf ? 'You cannot change your own status' : 'Toggle active status'}
                        >
                          {u.is_active ? <Badge tone={roleTone.resident}>Active</Badge> : <Badge tone="red"><UserX className="mr-1 h-3 w-3" />Inactive</Badge>}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-ink-soft">{new Date(u.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
