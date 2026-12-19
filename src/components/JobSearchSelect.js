import React, { useEffect, useMemo, useRef, useState } from 'react';
import api from '../services/api';

const JobSearchSelect = ({ value, onChange, placeholder = 'Search by job code, customer, or address…', label = 'Job' }) => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get('/api/admin/jobs');
        const list = Array.isArray(res.data.jobs) ? res.data.jobs : [];
        if (!cancelled) setJobs(list);
      } catch (_) {
        if (!cancelled) setJobs([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const selected = useMemo(() => {
    if (!value) return null;
    return (
      jobs.find(
        (j) =>
          String(j._id) === String(value) ||
          String(j.jobId || '').toLowerCase() === String(value).toLowerCase()
      ) || null
    );
  }, [jobs, value]);

  const filtered = useMemo(() => {
    const q = String(query || '').trim().toLowerCase();
    let rows = jobs.slice();
    if (q) {
      rows = rows.filter((j) => {
        const code = String(j.jobId || '').toLowerCase();
        const id = String(j._id || '').toLowerCase();
        const cust = String(j.customer?.name || j.customerName || '').toLowerCase();
        const pick = String(j.pickup?.description || '').toLowerCase();
        const drop = String(j.dropoff?.description || '').toLowerCase();
        const status = String(j.status || '').toLowerCase();
        return (
          code.includes(q) ||
          id.includes(q) ||
          cust.includes(q) ||
          pick.includes(q) ||
          drop.includes(q) ||
          status.includes(q)
        );
      });
    }
    rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return rows.slice(0, 60);
  }, [jobs, query]);

  const displayValue = selected
    ? `${selected.jobId || selected._id} · ${selected.status || ''}`
    : value || '';

  return (
    <div className="form-group" ref={wrapRef} style={{ position: 'relative' }}>
      <label>{label}</label>
      <input
        type="text"
        value={open ? query : displayValue}
        placeholder={loading ? 'Loading jobs…' : placeholder}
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
            maxHeight: 280,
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
            filtered.map((j) => (
              <button
                key={j._id}
                type="button"
                onClick={() => {
                  onChange(String(j._id));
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
                  background: String(j._id) === String(value) ? 'var(--gray-50)' : '#fff',
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                <div style={{ fontWeight: 600 }}>
                  {j.jobId || j._id}{' '}
                  <span style={{ fontWeight: 400, color: 'var(--gray-500)' }}>{j.status}</span>
                </div>
                <div style={{ color: 'var(--gray-500)', fontSize: 12 }}>
                  {(j.customer?.name || 'Customer') +
                    ' · ' +
                    (j.pickup?.description || '').slice(0, 40) +
                    ' → ' +
                    (j.dropoff?.description || '').slice(0, 40)}
                </div>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
};

export default JobSearchSelect;
