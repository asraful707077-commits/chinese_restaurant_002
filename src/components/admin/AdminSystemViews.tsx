import { useState } from 'react';
import { Database, Download, Lock, Plus, ShieldCheck, Star } from 'lucide-react';
import type {
  AdminPermission,
  AdminRoleId,
  AdminStaffUser,
  AuditLogEntry,
  ReviewRecord,
} from '../../../shared/types.ts';
import { apiRequest } from '../../lib/api.ts';
import { formatDateTime } from '../../lib/constants.ts';
import { AdmCard } from './AdminAnalyticsCenter.tsx';

const ALL_PERMS: AdminPermission[] = [
  'dashboard:view',
  'analytics:view',
  'orders:manage',
  'kitchen:manage',
  'reservations:manage',
  'menu:manage',
  'inventory:manage',
  'customers:manage',
  'marketing:manage',
  'cms:edit',
  'cms:publish',
  'design:manage',
  'finance:manage',
  'settings:manage',
  'roles:manage',
];

export function AdminReviewsModeration({
  reviews,
  adminToken,
  onRefresh,
}: {
  reviews: ReviewRecord[];
  adminToken: string;
  onRefresh: () => Promise<void>;
}) {
  const setStatus = async (id: string, status: ReviewRecord['status']) => {
    await apiRequest(`/api/admin/reviews/${id}`, { method: 'PATCH', token: adminToken, body: { status } });
    await onRefresh();
  };

  return (
    <div className="space-y-4">
      {reviews.map((r) => (
        <AdmCard key={r.id} className="flex flex-wrap items-start justify-between gap-4 text-xs">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm">{r.customerName}</span>
              <span className="inline-flex items-center gap-0.5 font-mono" style={{ color: 'var(--adm-warn)' }}>
                <Star className="h-3.5 w-3.5" fill="currentColor" /> {r.rating}.0
              </span>
              <span style={{ color: 'var(--adm-text-muted)' }}>· {r.dishName}</span>
            </div>
            <p className="leading-relaxed" style={{ color: 'var(--adm-text-secondary)' }}>{r.comment}</p>
            <div className="text-[11px]" style={{ color: 'var(--adm-text-muted)' }}>{formatDateTime(r.createdAt)}</div>
          </div>
          <div className="flex items-center gap-2">
            {(['published', 'pending', 'hidden'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatus(r.id, st)}
                className="rounded-full border px-3 py-1 capitalize cursor-pointer font-medium"
                style={{
                  backgroundColor: r.status === st ? 'var(--adm-accent-soft)' : 'transparent',
                  borderColor: r.status === st ? 'var(--adm-accent)' : 'var(--adm-border)',
                  color: r.status === st ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
                }}
              >
                {st}
              </button>
            ))}
          </div>
        </AdmCard>
      ))}
    </div>
  );
}

export function AdminAuditLogsTable({ logs }: { logs: AuditLogEntry[] }) {
  return (
    <AdmCard className="p-0 overflow-hidden">
      <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
        <h3 className="text-sm font-semibold">System Activity &amp; Audit Trail</h3>
        <p className="text-xs" style={{ color: 'var(--adm-text-muted)' }}>Immutable operational record of CMS publishes, theme edits, stock changes, and security updates</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}>
              <th className="py-2.5 px-5 font-medium">Actor</th>
              <th className="py-2.5 px-4 font-medium">Action</th>
              <th className="py-2.5 px-4 font-medium">Resource</th>
              <th className="py-2.5 px-4 font-medium">Detail</th>
              <th className="py-2.5 px-5 font-medium text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="py-2.5 px-5">
                  <div className="font-medium">{l.actorName}</div>
                  <div className="text-[10px] font-mono uppercase" style={{ color: 'var(--adm-text-muted)' }}>{l.actorRole}</div>
                </td>
                <td className="py-2.5 px-4 font-mono text-[11px]">{l.action}</td>
                <td className="py-2.5 px-4 capitalize">{l.resource}</td>
                <td className="py-2.5 px-4" style={{ color: 'var(--adm-text-secondary)' }}>{l.detail}</td>
                <td className="py-2.5 px-5 text-right font-mono tabular-nums whitespace-nowrap" style={{ color: 'var(--adm-text-muted)' }}>
                  {formatDateTime(l.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdmCard>
  );
}

export function AdminRbacPanel({
  mode,
  rolePermissions,
  roleLabels,
  staffUsers,
  adminToken,
  onRefresh,
}: {
  mode: 'roles' | 'permissions';
  rolePermissions: Record<AdminRoleId, AdminPermission[]>;
  roleLabels: Record<AdminRoleId, string>;
  staffUsers: AdminStaffUser[];
  adminToken: string;
  onRefresh: () => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState<AdminRoleId>('restaurant_manager');
  const [msg, setMsg] = useState<string | null>(null);

  const roles = Object.keys(roleLabels) as AdminRoleId[];

  const togglePerm = async (role: AdminRoleId, perm: AdminPermission) => {
    if (role === 'super_admin') return;
    const current = rolePermissions[role] || [];
    const next = current.includes(perm) ? current.filter((p) => p !== perm) : [...current, perm];
    await apiRequest('/api/admin/roles', {
      method: 'PUT',
      token: adminToken,
      body: { rolePermissions: { ...rolePermissions, [role]: next } },
    });
    await onRefresh();
  };

  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/staff', {
        method: 'POST',
        token: adminToken,
        body: { name, email, password, roleId },
      });
      setName('');
      setEmail('');
      setPassword('');
      setMsg('Staff account created successfully.');
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to create staff account.');
    }
  };

  if (mode === 'permissions') {
    return (
      <AdmCard className="p-0 overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--adm-border)' }}>
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
            Granular Role Permission Matrix (Server-Enforced RBAC)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--adm-border)', color: 'var(--adm-text-muted)' }}>
                <th className="py-2.5 px-4 font-medium">Permission</th>
                {roles.map((r) => (
                  <th key={r} className="py-2.5 px-2 text-center font-medium whitespace-nowrap">{roleLabels[r]}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
              {ALL_PERMS.map((perm) => (
                <tr key={perm}>
                  <td className="py-2 px-4 font-mono">{perm}</td>
                  {roles.map((r) => {
                    const checked = r === 'super_admin' || (rolePermissions[r] || []).includes(perm);
                    return (
                      <td key={r} className="py-2 px-2 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={r === 'super_admin'}
                          onChange={() => togglePerm(r, perm)}
                          className="cursor-pointer disabled:opacity-50"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdmCard>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
      <AdmCard className="lg:col-span-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-1.5">
          <Plus className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
          Invite Staff Member
        </h3>
        {msg && <div className="mb-3 rounded-xl px-3 py-2" style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}>{msg}</div>}
        <form onSubmit={addStaff} className="space-y-3">
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@qingcidining.com" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Temporary Password (min 8 chars)" className="w-full rounded-xl border bg-transparent px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)' }} />
          <select value={roleId} onChange={(e) => setRoleId(e.target.value as AdminRoleId)} className="w-full rounded-xl border px-3 py-2" style={{ borderColor: 'var(--adm-border-strong)', backgroundColor: 'var(--adm-surface)', color: 'var(--adm-text)' }}>
            {roles.map((r) => (
              <option key={r} value={r}>{roleLabels[r]}</option>
            ))}
          </select>
          <button type="submit" className="w-full rounded-xl py-2.5 font-medium cursor-pointer" style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}>
            Create Staff Account
          </button>
        </form>
      </AdmCard>
      <AdmCard className="lg:col-span-7">
        <h3 className="text-sm font-semibold mb-3">Team Directory ({staffUsers.length})</h3>
        <div className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
          {staffUsers.length === 0 ? (
            <p className="py-6" style={{ color: 'var(--adm-text-muted)' }}>Only the primary Super Admin account is active. Add managers or kitchen staff on the left.</p>
          ) : (
            staffUsers.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-medium">{s.name}</div>
                  <div style={{ color: 'var(--adm-text-muted)' }}>{s.email}</div>
                </div>
                <span className="rounded-full px-3 py-1 text-[11px] font-medium" style={{ backgroundColor: 'var(--adm-accent-soft)', color: 'var(--adm-accent)' }}>
                  {roleLabels[s.roleId]}
                </span>
              </div>
            ))
          )}
        </div>
      </AdmCard>
    </div>
  );
}

export function AdminSecurityAndBackup({
  mode,
  securitySettings,
  adminToken,
  onRefresh,
}: {
  mode: 'security' | 'notifications' | 'backup';
  securitySettings: Record<string, unknown>;
  adminToken: string;
  onRefresh: () => Promise<void>;
}) {
  const [msg, setMsg] = useState<string | null>(null);

  const toggleSetting = async (key: string) => {
    const next = { ...securitySettings, [key]: !securitySettings[key] };
    await apiRequest('/api/admin/security', { method: 'PUT', token: adminToken, body: next });
    setMsg('Policy updated.');
    window.setTimeout(() => setMsg(null), 2000);
    await onRefresh();
  };

  const downloadBackup = async () => {
    const res = await fetch('/api/admin/backup.json', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qingci-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'backup') {
    return (
      <AdmCard className="max-w-xl space-y-4">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Database className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
          Database Snapshot &amp; Safe Backup Export
        </h3>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--adm-text-muted)' }}>
          Export a sanitized JSON backup containing menu catalog, orders, reservations, inventory, CMS draft &amp; published snapshots, design themes, and audit logs (password hashes are automatically excluded).
        </p>
        <button
          type="button"
          onClick={downloadBackup}
          className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--adm-accent)', color: 'var(--adm-accent-ink)' }}
        >
          <Download className="h-4 w-4" />
          Download JSON Backup
        </button>
      </AdmCard>
    );
  }

  const keys = Object.keys(securitySettings);
  return (
    <AdmCard className="max-w-xl space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Lock className="h-4 w-4" style={{ color: 'var(--adm-accent)' }} />
          {mode === 'notifications' ? 'Notification Channel Policies' : 'Security & Session Controls'}
        </h3>
        {msg && <span style={{ color: 'var(--adm-success)' }}>{msg}</span>}
      </div>
      <div className="divide-y" style={{ borderColor: 'var(--adm-border)' }}>
        {keys.map((k) => (
          <div key={k} className="flex items-center justify-between py-3">
            <span className="font-medium capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
            {typeof securitySettings[k] === 'boolean' ? (
              <button
                type="button"
                onClick={() => toggleSetting(k)}
                className="rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer"
                style={{
                  backgroundColor: securitySettings[k] ? 'var(--adm-accent-soft)' : 'var(--adm-surface-alt)',
                  color: securitySettings[k] ? 'var(--adm-accent)' : 'var(--adm-text-muted)',
                }}
              >
                {securitySettings[k] ? 'Enabled' : 'Disabled'}
              </button>
            ) : (
              <span className="font-mono" style={{ color: 'var(--adm-text-muted)' }}>{String(securitySettings[k])}</span>
            )}
          </div>
        ))}
      </div>
    </AdmCard>
  );
}
