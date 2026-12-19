import React, { useEffect, useMemo, useRef, useState } from 'react';
import api from '../services/api';

/**
 * Searchable user picker for admin tools.
 * roleFilter: 'customer' | 'rider' | null (all)
 */
const UserSearchSelect = ({
  value,
  onChange,
  roleFilter = null,
  placeholder = 'Search by name or email…',
  label = 'User',
}) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        let list = [];
        if (roleFilter === 'customer') {
          const res = await api.get('/api/admin/customers');
          list = Array.isArray(res.data.customers) ? res.data.customers : res.data.users || [];
        } else if (roleFilter === 'rider') {
          const res = await api.get('/api/admin/riders');
          list = Array.isArray(res.data.riders) ? res.data.riders : res.data.users || [];
        } else if (roleFilter === 'merchant') {
          const res = await api.get('/api/admin/merchants');
          list = Array.isArray(res.data.merchants) ? res.data.merchants : res.data.users || [];
        } else {
          const res = await api.get('/api/admin/users');
          list = Array.isArray(res.data.users) ? res.data.users : [];
        }
        if (!cancelled) setUsers(list);
      } catch (_) {
        if (!cancelled) setUsers([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [roleFilter]);

  useEffect(() => {
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const selected = useMemo(
    () => users.find((u) => String(u._id) === String(value)) || null,
    [users, value]
  );

  const filtered = useMemo(() => {
    const q = String(query || '')
      .trim()
      .toLowerCase();
    let rows = users.slice();
    if (q) {
      rows = rows.filter((u) => {
        const name = String(u.name || '').toLowerCase();
        const email = String(u.email || '').toLowerCase();
        const phone = String(u.phone || u.whatsapp || '').toLowerCase();
        return name.includes(q) || email.includes(q) || phone.includes(q);
      });
    }
    rows.sort((a, b) =>
      String(a.name || a.email || '').localeCompare(String(b.name || b.email || ''), undefined, {
        sensitivity: 'base',
      })
    );
    return rows.slice(0, 80);
  }, [users, query]);

  const displayValue = selected
    ? `${selected.name || 'User'}${selected.email ? ` · ${selected.email}` : ''}`
    : '';

  return (
    <div className="form-group" ref={wrapRef} style={{ position: 'relative' }}>
      <label>{label}</label>
      <input
        type="text"
        value={open ? query : displayValue}
        placeholder={loading ? 'Loading users…' : placeholder}
        onFocus={() => {
          setOpen(true);
          setQuery('');
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        autoComplete="off"
        style={{ width: '100%' }}
      />
      {value && !open ? (
        <button
          type="button"
          className="btn btn-secondary"
          style={{ marginTop: 6, padding: '4px 10px', fontSize: 12 }}
          onClick={() => {
            onChange('');
            setQuery('');
          }}
        >
          Clear selection
        </button>
      ) : null}
      {open ? (
        <div
          style={{
            position: 'absolute',
            zIndex: 40,
            left: 0,
            right: 0,
            top: '100%',
            marginTop: 4,
            maxHeight: 260,
            overflowY: 'auto',
            background: '#fff',
            border: '1px solid var(--gray-200)',
            borderRadius: 10,
            boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
          }}
        >
          {loading ? (
            <div style={{ padding: 12, fontSize: 13, color: 'var(--gray-500)' }}>Loading…</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: 12, fontSize: 13, color: 'var(--gray-500)' }}>No matches</div>
          ) : (
            filtered.map((u) => (
              <button
                key={u._id}
                type="button"
                onClick={() => {
                  onChange(String(u._id));
                  setOpen(false);
                  setQuery('');
                }}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  padding: '10px 12px',
                  border: 'none',
                  borderBottom: '1px solid var(--gray-100)',
                  background: String(u._id) === String(value) ? 'var(--gray-50)' : '#fff',
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <div style={{ fontWeight: 600 }}>{u.name || 'Unnamed'}</div>
                <div style={{ color: 'var(--gray-500)', fontSize: 12 }}>
                  {[u.email, u.phone || u.whatsapp, u.role].filter(Boolean).join(' · ')}
                </div>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
};

export default UserSearchSelect;
