import React, { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';

const DESK_PERMS = [
  { key: 'payment', label: 'Payment desk' },
  { key: 'riders', label: 'Riders' },
  { key: 'merchants', label: 'Merchants' },
  { key: 'customers', label: 'Customers' },
  { key: 'kyc', label: 'KYC' },
  { key: 'security', label: 'Security' },
  { key: 'jobs', label: 'Jobs' },
  { key: 'disputes', label: 'Disputes' },
  { key: 'finance', label: 'Finance' },
  { key: 'withdrawals', label: 'Withdrawals' },
  { key: 'notify', label: 'Notify' },
  { key: 'email', label: 'Email' },
  { key: 'reports', label: 'Reports' },
];

const NAV_PERMS = [
  { key: 'createCustomer', label: 'Register customer' },
  { key: 'bookForCustomer', label: 'Book for customer' },
  { key: 'applications', label: 'Rider / merchant application' },
  { key: 'grouping', label: 'Grouping & AI' },
  { key: 'cancelDispute', label: 'Cancel & Dispute' },
  { key: 'credits', label: 'Credits' },
];

const ELEVATED_PERMS = [
  { key: 'settings', label: 'Settings tab' },
  { key: 'managersTab', label: 'Managers tab' },
  { key: 'documentDelete', label: 'Delete identity documents' },
  { key: 'documentDownload', label: 'Download identity documents' },
  { key: 'dataTools', label: 'Data tools (purge / delete jobs)' },
];

const Toggle = ({ on, onChange, label }) => (
  <label
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      padding: '10px 12px',
      borderRadius: 10,
      border: '1px solid var(--gray-200)',
      background: on ? 'rgba(16,185,129,0.08)' : '#fff',
      cursor: 'pointer',
      fontSize: 13,
    }}
  >
    <span>{label}</span>
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={(e) => {
        e.preventDefault();
        onChange(!on);
      }}
      style={{
        width: 46,
        height: 26,
        borderRadius: 999,
        border: 'none',
        background: on ? 'var(--primary)' : '#d1d5db',
        position: 'relative',
        flexShrink: 0,
        cursor: 'pointer',
        transition: 'background 0.15s',
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: 3,
          left: on ? 22 : 3,
          width: 20,
          height: 20,
          borderRadius: '50%',
          background: '#fff',
          transition: 'left 0.15s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
        }}
      />
    </button>
  </label>
);

const ManagersDesk = () => {
  const [list, setList] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [selected, setSelected] = useState(null);
  const [perms, setPerms] = useState({});
  const [search, setSearch] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/api/admin/managers');
      setList(res.data.managers || []);
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to load managers');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        String(m.name || '').toLowerCase().includes(q) ||
        String(m.email || '').toLowerCase().includes(q) ||
        String(m.phone || '').toLowerCase().includes(q)
    );
  }, [list, search]);

  const create = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await api.post('/api/admin/managers', form);
      setMsg('Manager created / promoted');
      setForm({ name: '', email: '', phone: '', password: '' });
      load();
    } catch (ex) {
      setErr(ex.response?.data?.message || 'Create failed');
    }
  };

  const open = (m) => {
    setSelected(m);
    const mp = m.managerPermissions || {};
    const next = {};
    [...DESK_PERMS, ...NAV_PERMS, ...ELEVATED_PERMS].forEach(({ key }) => {
      next[key] = mp[key] === true || (DESK_PERMS.some((d) => d.key === key) && mp[key] !== false);
    });
    // desk defaults true unless explicit false; elevated/nav default false
    DESK_PERMS.forEach(({ key }) => {
      next[key] = mp[key] !== false;
    });
    NAV_PERMS.forEach(({ key }) => {
      next[key] = mp[key] === true;
    });
    ELEVATED_PERMS.forEach(({ key }) => {
      next[key] = mp[key] === true;
    });
    setPerms(next);
  };

  const savePerms = async () => {
    if (!selected) return;
    setMsg('');
    setErr('');
    try {
      const res = await api.put(`/api/admin/managers/${selected._id || selected.id}/permissions`, {
        permissions: { ...perms },
      });
      setMsg('Permissions saved');
      setSelected({ ...selected, managerPermissions: res.data.managerPermissions });
      load();
    } catch (ex) {
      setErr(ex.response?.data?.message || 'Save failed');
    }
  };

  if (selected) {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ fontSize: 18, margin: 0 }}>Manager · {selected.name}</h2>
          <button type="button" className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => setSelected(null)}>
            ← Back
          </button>
        </div>
        {msg && <div style={{ background: '#f0fdf4', color: '#166534', padding: 10, borderRadius: 8, marginBottom: 10 }}>{msg}</div>}
        {err && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 8, marginBottom: 10 }}>{err}</div>}
        <div className="card" style={{ padding: 16, marginBottom: 12 }}>
          <div style={{ fontSize: 13, lineHeight: 1.7 }}>
            <div><strong>Email:</strong> {selected.email}</div>
            <div><strong>Phone:</strong> {selected.phone || '—'}</div>
          </div>
        </div>
        <div className="card" style={{ padding: 16, marginBottom: 12 }}>
          <h3 style={{ fontSize: 14, marginTop: 0 }}>Dashboard tabs</h3>
          <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
            {DESK_PERMS.map(({ key, label }) => (
              <Toggle key={key} label={label} on={!!perms[key]} onChange={(v) => setPerms((p) => ({ ...p, [key]: v }))} />
            ))}
          </div>
        </div>
        <div className="card" style={{ padding: 16, marginBottom: 12 }}>
          <h3 style={{ fontSize: 14, marginTop: 0 }}>Navbar pages</h3>
          <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
            {NAV_PERMS.map(({ key, label }) => (
              <Toggle key={key} label={label} on={!!perms[key]} onChange={(v) => setPerms((p) => ({ ...p, [key]: v }))} />
            ))}
          </div>
        </div>
        <div className="card" style={{ padding: 16, marginBottom: 12 }}>
          <h3 style={{ fontSize: 14, marginTop: 0 }}>Elevated (normally admin-only)</h3>
          <p style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 0 }}>
            Grant only when needed. Includes settings, document tools, data purge, and managers tab.
          </p>
          <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
            {ELEVATED_PERMS.map(({ key, label }) => (
              <Toggle key={key} label={label} on={!!perms[key]} onChange={(v) => setPerms((p) => ({ ...p, [key]: v }))} />
            ))}
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={savePerms}>
          Save permissions
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 8 }}>Managers</h2>
      <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 12 }}>
        Promote managers and control desk tabs, navbar pages, and elevated tools.
      </p>
      {msg && <div style={{ background: '#f0fdf4', color: '#166534', padding: 10, borderRadius: 8, marginBottom: 10 }}>{msg}</div>}
      {err && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 8, marginBottom: 10 }}>{err}</div>}

      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <h3 style={{ fontSize: 15, marginBottom: 12 }}>Add / promote manager</h3>
        <form onSubmit={create} style={{ display: 'grid', gap: 8, maxWidth: 420 }}>
          <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input placeholder="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <input
            placeholder="Password"
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
          <button type="submit" className="btn btn-primary">
            Save manager
          </button>
        </form>
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search manager name or email…"
        style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--gray-200)', width: '100%', maxWidth: 360, marginBottom: 12 }}
      />

      {filtered.map((m) => (
        <div
          key={m._id}
          className="card"
          role="button"
          tabIndex={0}
          onClick={() => open(m)}
          onKeyDown={(e) => e.key === 'Enter' && open(m)}
          style={{ padding: 12, marginBottom: 8, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
        >
          <div>
            <strong>{m.name}</strong>
            <div style={{ fontSize: 13, color: 'var(--gray-500)' }}>{m.email} · {m.phone || '—'}</div>
          </div>
          <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>Permissions →</span>
        </div>
      ))}
      {filtered.length === 0 && <p style={{ color: 'var(--gray-500)' }}>No managers yet</p>}
    </div>
  );
};

export default ManagersDesk;
