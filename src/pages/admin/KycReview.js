import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const isPdfUrl = (url) => {
  const u = String(url || '').toLowerCase();
  if (!u) return false;
  // Prefer image rendering for common image hosts / extensions
  if (u.includes('/image/upload/')) return false;
  if (/\.(jpe?g|png|gif|webp|bmp|heic)(\?|$)/i.test(u)) return false;
  if (u.includes('res.cloudinary.com') && !u.includes('/raw/upload')) return false;
  if (/\.pdf(\?|$)/.test(u)) return true;
  if (u.includes('/raw/upload') && u.includes('.pdf')) return true;
  return false;
};

const MediaCard = ({ url, label, onDelete }) => {
  const [broken, setBroken] = useState(false);
  if (!url) return null;
  const pdf = isPdfUrl(url);

  return (
    <div style={{ marginBottom: 12, maxWidth: 200 }}>
      {!pdf && !broken ? (
        <a href={url} target="_blank" rel="noreferrer noopener">
          <img
            src={url}
            alt={label || ''}
            referrerPolicy="no-referrer"
            crossOrigin="anonymous"
            onError={() => setBroken(true)}
            style={{
              width: 180,
              height: 180,
              objectFit: 'cover',
              borderRadius: 12,
              border: '1px solid var(--gray-200)',
              display: 'block',
              background: '#f9fafb',
            }}
          />
        </a>
      ) : (
        <div
          style={{
            width: 180,
            height: pdf ? 100 : 180,
            borderRadius: 12,
            border: '1px solid var(--gray-200)',
            background: '#f3f4f6',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
            color: 'var(--gray-500)',
            padding: 8,
            textAlign: 'center',
            gap: 6,
          }}
        >
          <span>{pdf ? 'PDF document' : 'Image preview blocked — use Open'}</span>
          <a href={url} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: 'var(--primary)' }}>
            Open full size
          </a>
        </div>
      )}
      <div style={{ fontSize: 12, fontWeight: 600, marginTop: 6 }}>{label}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
        <a href={url} target="_blank" rel="noreferrer noopener" style={{ fontSize: 12, fontWeight: 600 }}>
          Open
        </a>
        <a href={url} download target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>
          Download
        </a>
        {onDelete && (
          <button type="button" onClick={() => onDelete(url)} style={{ fontSize: 12, color: 'var(--danger)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
            Delete
          </button>
        )}
      </div>
    </div>
  );
};

const KycReview = () => {
  const { user } = useAuth();
  const canAct = user?.role === 'admin' || user?.role === 'manager';
  const isAdmin = user?.role === 'admin';
  const [list, setList] = useState([]);
  const [filter, setFilter] = useState('under_review');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [expanded, setExpanded] = useState({});
  const [kycSearch, setKycSearch] = useState('');
  const [detailId, setDetailId] = useState(null);

  const load = async () => {
    setErr('');
    try {
      const res = await api.get('/api/admin/customers/kyc', { params: { status: filter || undefined } });
      setList(res.data.customers || []);
    } catch (e) {
      setErr(e.response?.data?.message || 'Failed to load KYC');
    }
  };

  useEffect(() => {
    load();
  }, [filter]);

  const act = async (id, action, noteArg) => {
    setMsg('');
    setErr('');
    let note = noteArg;
    if (action === 'reject' && (note == null || note === '')) {
      note = window.prompt('Rejection reason') || 'Documents could not be verified';
    }
    if (action === 'revoke' && (note == null || note === '')) {
      note = 'Verification revoked by admin — please re-submit valid documents';
    }
    try {
      await api.put(`/api/admin/customers/${id}/kyc`, { action, note });
      setMsg(action === 'revoke' ? 'KYC verification revoked' : `KYC ${action}d`);
      load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Action failed');
    }
  };

  const deleteMedia = async (customerId, field, url) => {
    if (!window.confirm('Delete this document from the user record?')) return;
    try {
      await api.delete('/api/admin/media', { data: { customerId, field, url } });
      setMsg('Document removed');
      load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div className="card" style={{ padding: 16 }}>
      <h2 style={{ fontSize: 18, marginBottom: 12 }}>Customer KYC</h2>
      {msg && <p style={{ color: 'var(--success)' }}>{msg}</p>}
      {err && <p style={{ color: 'var(--danger)' }}>{err}</p>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center' }}>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="under_review">Under review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="">All submitted</option>
        </select>
        <input
          type="search"
          value={kycSearch}
          onChange={(e) => setKycSearch(e.target.value)}
          placeholder="Search name or email…"
          style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--gray-200)', minWidth: 200, flex: '1 1 180px' }}
        />
      </div>
      {list.length === 0 && <p style={{ color: 'var(--gray-500)' }}>No submissions.</p>}
      {list
        .filter((c) => {
          const q = kycSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            String(c.name || '').toLowerCase().includes(q) ||
            String(c.email || '').toLowerCase().includes(q) ||
            String(c.phone || '').toLowerCase().includes(q)
          );
        })
        .map((c) => {
        const d = c.kycData || {};
        const open = detailId === c._id || !!expanded[c._id];
        if (detailId && detailId !== c._id) return null;
        return (
          <div
            key={c._id}
            style={{ borderTop: detailId ? 'none' : '1px solid var(--gray-200)', padding: '14px 0', cursor: detailId ? 'default' : 'pointer' }}
            onClick={() => { if (!detailId) setDetailId(c._id); }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <strong>{c.name}</strong>
                <div style={{ fontSize: 13, color: 'var(--gray-600)' }}>
                  {c.email} · {c.phone}
                </div>
                <div style={{ fontSize: 13, marginTop: 4 }}>
                  Type: <strong>{c.kycType || '—'}</strong> · Status: <span className="badge">{c.kycStatus}</span>
                  {c.kycRejectReason ? <span style={{ color: 'var(--danger)' }}> — {c.kycRejectReason}</span> : null}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '6px 12px', fontSize: 12 }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (detailId === c._id) setDetailId(null);
                  else setDetailId(c._id);
                }}
              >
                {open ? '← Back' : 'View all details'}
              </button>
            </div>

            {open && (
              <div style={{ marginTop: 12, padding: 12, background: 'var(--gray-50)', borderRadius: 12 }}>
                <div style={{ fontSize: 13, lineHeight: 1.7, marginBottom: 12 }}>
                  {d.ninNumber && (
                    <div>
                      <strong>NIN number:</strong> {d.ninNumber}
                    </div>
                  )}
                  {d.licenceNumber && (
                    <div>
                      <strong>Licence number:</strong> {d.licenceNumber}
                    </div>
                  )}
                  {d.licenceExpiry && (
                    <div>
                      <strong>Licence expiry:</strong> {String(d.licenceExpiry).slice(0, 10)}
                    </div>
                  )}
                  {d.reviewedAt && (
                    <div>
                      <strong>Reviewed:</strong> {new Date(d.reviewedAt).toLocaleString()}
                    </div>
                  )}
                  <div>
                    <strong>Submitted:</strong> {c.createdAt ? new Date(c.createdAt).toLocaleString() : '—'}
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                  <MediaCard
                    url={d.ninPhotoUrl}
                    label="NIN photo / document"
                    onDelete={isAdmin ? () => deleteMedia(c._id, 'kycData.ninPhotoUrl', d.ninPhotoUrl) : undefined}
                  />
                  <MediaCard
                    url={d.licenceFrontUrl}
                    label="Licence front"
                    onDelete={isAdmin ? () => deleteMedia(c._id, 'kycData.licenceFrontUrl', d.licenceFrontUrl) : undefined}
                  />
                  <MediaCard
                    url={d.licenceBackUrl}
                    label="Licence back"
                    onDelete={isAdmin ? () => deleteMedia(c._id, 'kycData.licenceBackUrl', d.licenceBackUrl) : undefined}
                  />
                  <MediaCard
                    url={d.selfieUrl}
                    label="Selfie"
                    onDelete={isAdmin ? () => deleteMedia(c._id, 'kycData.selfieUrl', d.selfieUrl) : undefined}
                  />
                </div>
              </div>
            )}

            {c.kycStatus === 'under_review' && canAct && (
              <div style={{ marginTop: 10, gap: 8, display: 'flex', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary" onClick={() => act(c._id, 'approve')}>
                  Approve
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => act(c._id, 'reject')}>
                  Reject
                </button>
              </div>
            )}
            {c.kycStatus === 'approved' && canAct && (
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
                  onClick={() => {
                    const note = window.prompt(
                      'Reason for revoking KYC verification (shown to customer):',
                      'Verification revoked — please re-submit valid documents'
                    );
                    if (note == null) return;
                    act(c._id, 'revoke', note);
                  }}
                >
                  Revoke verification
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default KycReview;
