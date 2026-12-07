import React, { useEffect, useState } from 'react';
import AdminNavbar from '../../components/AdminNavbar';
import api from '../../services/api';

const defaultCancelReasons = [
  { id: 'changed_plans', label: 'Changed plans', active: true, sort: 1 },
  { id: 'wrong_address', label: 'Wrong address', active: true, sort: 2 },
  { id: 'too_long', label: 'Taking too long', active: true, sort: 3 },
  { id: 'ordered_by_mistake', label: 'Ordered by mistake', active: true, sort: 4 },
  { id: 'other', label: 'Other', active: true, sort: 99 },
];

const defaultDisputeReasons = [
  { id: 'not_delivered', label: 'Item not delivered', active: true, sort: 1, roles: [] },
  { id: 'damaged', label: 'Item damaged', active: true, sort: 2, roles: [] },
  { id: 'wrong_item', label: 'Wrong item / package', active: true, sort: 3, roles: [] },
  { id: 'rude_conduct', label: 'Rude or unsafe conduct', active: true, sort: 4, roles: [] },
  { id: 'payment_issue', label: 'Payment or pricing issue', active: true, sort: 5, roles: [] },
  { id: 'other', label: 'Other', active: true, sort: 99, roles: [] },
];

const CancelDisputeSettings = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [cfg, setCfg] = useState({
    retainVatOnCancel: true,
    retainVatEnabled: true,
    cancelFineEnabled: true,
    cancelFineAcceptedPercent: 15,
    cancelFineLivePercent: 25,
    cancelFineAccepted: 500,
    cancelFineLive: 750,
    disputeWindowDays: 14,
    cancelReasons: defaultCancelReasons,
    disputeReasons: defaultDisputeReasons,
  });

  // Admin tools
  const [jobId, setJobId] = useState('');
  const [cancelReasonId, setCancelReasonId] = useState('admin_cancel');
  const [cancelNote, setCancelNote] = useState('');
  const [applyRiderFine, setApplyRiderFine] = useState(false);
  const [toolBusy, setToolBusy] = useState(false);
  const [toolMsg, setToolMsg] = useState('');

  const [customerId, setCustomerId] = useState('');
  const [customerAmount, setCustomerAmount] = useState('');
  const [customerNarration, setCustomerNarration] = useState('');

  const [riderId, setRiderId] = useState('');
  const [riderAmount, setRiderAmount] = useState('');
  const [riderNarration, setRiderNarration] = useState('');

  const applyCancelDisputeFromSettings = (c = {}) => {
    setCfg({
      retainVatOnCancel: c.retainVatOnCancel !== false && c.retainVatEnabled !== false,
      retainVatEnabled: c.retainVatEnabled !== false && c.retainVatOnCancel !== false,
      cancelFineEnabled: c.cancelFineEnabled !== false,
      cancelFineAcceptedPercent:
        c.cancelFineAcceptedPercent != null ? Number(c.cancelFineAcceptedPercent) : 15,
      cancelFineLivePercent:
        c.cancelFineLivePercent != null ? Number(c.cancelFineLivePercent) : 25,
      cancelFineAccepted: Number(c.cancelFineAccepted) >= 0 ? Number(c.cancelFineAccepted) : 500,
      cancelFineLive: Number(c.cancelFineLive) >= 0 ? Number(c.cancelFineLive) : 750,
      disputeWindowDays: Number(c.disputeWindowDays) > 0 ? Number(c.disputeWindowDays) : 14,
      cancelReasons:
        Array.isArray(c.cancelReasons) && c.cancelReasons.length
          ? c.cancelReasons
          : defaultCancelReasons,
      disputeReasons:
        Array.isArray(c.disputeReasons) && c.disputeReasons.length
          ? c.disputeReasons
          : defaultDisputeReasons,
    });
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/api/settings');
      const c = res.data?.settings?.cancelAndDispute || {};
      applyCancelDisputeFromSettings(c);
      if (c.cancelReasons?.length) {
        setCancelReasonId(c.cancelReasons[0].id);
      }
    } catch (e) {
      setError(e.response?.data?.message || e.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    const payload = {
      retainVatOnCancel: !!cfg.retainVatEnabled,
      retainVatEnabled: !!cfg.retainVatEnabled,
      cancelFineEnabled: !!cfg.cancelFineEnabled,
      cancelFineAcceptedPercent: Math.min(
        100,
        Math.max(0, Number(cfg.cancelFineAcceptedPercent) || 0)
      ),
      cancelFineLivePercent: Math.min(
        100,
        Math.max(0, Number(cfg.cancelFineLivePercent) || 0)
      ),
      cancelFineAccepted: Math.max(0, Math.round(Number(cfg.cancelFineAccepted) || 0)),
      cancelFineLive: Math.max(0, Math.round(Number(cfg.cancelFineLive) || 0)),
      disputeWindowDays: Math.min(
        90,
        Math.max(1, Math.round(Number(cfg.disputeWindowDays) || 14))
      ),
      cancelReasons: cfg.cancelReasons,
      disputeReasons: cfg.disputeReasons,
    };
    try {
      const res = await api.put('/api/settings', { cancelAndDispute: payload });
      if (!res.data?.success) {
        throw new Error(res.data?.message || 'Save failed');
      }
      const saved = res.data?.settings?.cancelAndDispute;
      if (saved && typeof saved === 'object') {
        applyCancelDisputeFromSettings(saved);
      } else {
        await load();
      }
      setMessage(
        `Saved. VAT retain: ${payload.retainVatEnabled ? 'on' : 'off'} · Fine: ${
          payload.cancelFineEnabled ? 'on' : 'off'
        } · Accept ${payload.cancelFineAcceptedPercent}% · Live ${payload.cancelFineLivePercent}% · Window ${payload.disputeWindowDays}d`
      );
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const updateReason = (listKey, index, field, value) => {
    setCfg((prev) => {
      const list = [...(prev[listKey] || [])];
      list[index] = { ...list[index], [field]: value };
      return { ...prev, [listKey]: list };
    });
  };

  const addReason = (listKey) => {
    setCfg((prev) => {
      const list = [...(prev[listKey] || [])];
      const id = `reason_${Date.now().toString(36)}`;
      list.push(
        listKey === 'disputeReasons'
          ? { id, label: 'New reason', active: true, sort: list.length + 1, roles: [] }
          : { id, label: 'New reason', active: true, sort: list.length + 1 }
      );
      return { ...prev, [listKey]: list };
    });
  };

  const removeReason = (listKey, index) => {
    setCfg((prev) => {
      const list = [...(prev[listKey] || [])];
      list.splice(index, 1);
      return { ...prev, [listKey]: list };
    });
  };

  const adminCancel = async () => {
    if (!jobId.trim()) {
      setToolMsg('Enter job Mongo id or use the job id from admin jobs');
      return;
    }
    if (!window.confirm('Cancel this job as admin?')) return;
    setToolBusy(true);
    setToolMsg('');
    try {
      const res = await api.post(`/api/admin/jobs/${jobId.trim()}/cancel`, {
        reasonId: cancelReasonId || 'admin_cancel',
        note: cancelNote,
        applyRiderFine: !!applyRiderFine,
      });
      setToolMsg(
        res.data.message +
          (res.data.creditIssued ? ` · Customer credit ₦${Number(res.data.creditIssued).toLocaleString()}` : '') +
          (res.data.riderFineIssued ? ` · Rider fine ₦${Number(res.data.riderFineIssued).toLocaleString()}` : '')
      );
    } catch (e) {
      setToolMsg(e.response?.data?.message || e.message || 'Cancel failed');
    } finally {
      setToolBusy(false);
    }
  };

  const creditCustomer = async () => {
    if (!customerId.trim() || !customerAmount) {
      setToolMsg('Customer id and amount required');
      return;
    }
    setToolBusy(true);
    setToolMsg('');
    try {
      const res = await api.post(`/api/admin/customers/${customerId.trim()}/wallet-credit`, {
        amount: Number(customerAmount),
        narration: customerNarration || 'Admin credit',
      });
      setToolMsg(
        `${res.data.message}. Balance ₦${Number(res.data.walletCreditBalance || 0).toLocaleString()}`
      );
    } catch (e) {
      setToolMsg(e.response?.data?.message || e.message || 'Credit failed');
    } finally {
      setToolBusy(false);
    }
  };

  const creditRider = async () => {
    if (!riderId.trim() || !riderAmount) {
      setToolMsg('Rider id and amount required');
      return;
    }
    setToolBusy(true);
    setToolMsg('');
    try {
      const res = await api.post(`/api/admin/riders/${riderId.trim()}/earnings-credit`, {
        amount: Number(riderAmount),
        narration: riderNarration || 'Admin earnings credit',
      });
      setToolMsg(
        `${res.data.message}. Available ₦${Number(res.data.availableBalance || 0).toLocaleString()}`
      );
    } catch (e) {
      setToolMsg(e.response?.data?.message || e.message || 'Credit failed');
    } finally {
      setToolBusy(false);
    }
  };

  if (loading) {
    return (
      <div>
        <AdminNavbar />
        <div className="container" style={{ padding: '24px 16px' }}>
          Loading…
        </div>
      </div>
    );
  }

  return (
    <div>
      <AdminNavbar />
      <div className="container" style={{ padding: '24px 16px', maxWidth: 900 }}>
        <h1 style={{ fontSize: 22, marginBottom: 8 }}>Cancel &amp; Dispute</h1>
        <p style={{ color: 'var(--gray-600)', fontSize: 14, marginBottom: 20 }}>
          Policy, reasons, admin cancel, and manual credits (customer wallet / rider available balance).
        </p>

        {message ? (
          <div className="alert alert-success" style={{ marginBottom: 12 }}>
            {message}
          </div>
        ) : null}
        {error ? (
          <div className="alert alert-error" style={{ marginBottom: 12 }}>
            {error}
          </div>
        ) : null}

        <form onSubmit={save}>
          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, marginTop: 0 }}>Cancel money policy</h2>
            <div
              className="form-group"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <span style={{ fontSize: 14, fontWeight: 500 }}>Retain VAT on cancel</span>
              <button
                type="button"
                role="switch"
                aria-checked={!!cfg.retainVatEnabled}
                onClick={() =>
                  setCfg((p) => {
                    const next = !p.retainVatEnabled;
                    return { ...p, retainVatEnabled: next, retainVatOnCancel: next };
                  })
                }
                style={{
                  width: 48,
                  height: 28,
                  borderRadius: 14,
                  border: 'none',
                  cursor: 'pointer',
                  background: cfg.retainVatEnabled ? 'var(--primary)' : '#cbd5e1',
                  position: 'relative',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: 3,
                    left: cfg.retainVatEnabled ? 22 : 3,
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: '#fff',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                  }}
                />
              </button>
            </div>
            <div
              className="form-group"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <span style={{ fontSize: 14, fontWeight: 500 }}>Rider cancel fine enabled</span>
              <button
                type="button"
                role="switch"
                aria-checked={!!cfg.cancelFineEnabled}
                onClick={() => setCfg((p) => ({ ...p, cancelFineEnabled: !p.cancelFineEnabled }))}
                style={{
                  width: 48,
                  height: 28,
                  borderRadius: 14,
                  border: 'none',
                  cursor: 'pointer',
                  background: cfg.cancelFineEnabled ? 'var(--primary)' : '#cbd5e1',
                  position: 'relative',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: 3,
                    left: cfg.cancelFineEnabled ? 22 : 3,
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    background: '#fff',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                  }}
                />
              </button>
            </div>
            <div className="form-group">
              <label>Fine after accept (% of refundable amount)</label>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={cfg.cancelFineAcceptedPercent}
                disabled={!cfg.cancelFineEnabled}
                onChange={(e) =>
                  setCfg((p) => ({
                    ...p,
                    cancelFineAcceptedPercent:
                      e.target.value === '' ? '' : Number(e.target.value),
                  }))
                }
              />
            </div>
            <div className="form-group">
              <label>Fine while live (% of refundable amount)</label>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={cfg.cancelFineLivePercent}
                disabled={!cfg.cancelFineEnabled}
                onChange={(e) =>
                  setCfg((p) => ({
                    ...p,
                    cancelFineLivePercent: e.target.value === '' ? '' : Number(e.target.value),
                  }))
                }
              />
            </div>
          </div>

          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, marginTop: 0 }}>Dispute / report window</h2>
            <div className="form-group">
              <label>Report button available for (days after delivery)</label>
              <input
                type="number"
                min={1}
                max={90}
                step={1}
                value={cfg.disputeWindowDays}
                onChange={(e) =>
                  setCfg((p) => ({
                    ...p,
                    disputeWindowDays: e.target.value === '' ? '' : Number(e.target.value),
                  }))
                }
              />
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              alignItems: 'center',
              marginBottom: 16,
              padding: '12px 14px',
              background: 'var(--gray-50)',
              borderRadius: 10,
              border: '1px solid var(--gray-200)',
            }}
          >
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ minWidth: 160 }}>
              {saving ? 'Saving…' : 'Save settings'}
            </button>
            <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>
              Saves toggles, fine %, report window, and reasons below.
            </span>
          </div>

          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: 16, margin: 0 }}>Cancel reasons</h2>
              <button type="button" className="btn btn-secondary" onClick={() => addReason('cancelReasons')}>
                Add reason
              </button>
            </div>
            {(cfg.cancelReasons || []).map((r, i) => (
              <div
                key={r.id || i}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 2fr 80px 70px 40px',
                  gap: 8,
                  alignItems: 'center',
                  marginTop: 10,
                }}
              >
                <input
                  value={r.id}
                  onChange={(e) => updateReason('cancelReasons', i, 'id', e.target.value)}
                  placeholder="id"
                />
                <input
                  value={r.label}
                  onChange={(e) => updateReason('cancelReasons', i, 'label', e.target.value)}
                  placeholder="Label"
                />
                <input
                  type="number"
                  value={r.sort}
                  onChange={(e) => updateReason('cancelReasons', i, 'sort', Number(e.target.value))}
                />
                <label style={{ fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={r.active !== false}
                    onChange={(e) => updateReason('cancelReasons', i, 'active', e.target.checked)}
                  />{' '}
                  Active
                </label>
                <button type="button" className="btn btn-secondary" onClick={() => removeReason('cancelReasons', i)}>
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: 16, margin: 0 }}>Dispute reasons</h2>
              <button type="button" className="btn btn-secondary" onClick={() => addReason('disputeReasons')}>
                Add reason
              </button>
            </div>
            {(cfg.disputeReasons || []).map((r, i) => (
              <div
                key={r.id || i}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 2fr 80px 70px 40px',
                  gap: 8,
                  alignItems: 'center',
                  marginTop: 10,
                }}
              >
                <input
                  value={r.id}
                  onChange={(e) => updateReason('disputeReasons', i, 'id', e.target.value)}
                />
                <input
                  value={r.label}
                  onChange={(e) => updateReason('disputeReasons', i, 'label', e.target.value)}
                />
                <input
                  type="number"
                  value={r.sort}
                  onChange={(e) => updateReason('disputeReasons', i, 'sort', Number(e.target.value))}
                />
                <label style={{ fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={r.active !== false}
                    onChange={(e) => updateReason('disputeReasons', i, 'active', e.target.checked)}
                  />{' '}
                  Active
                </label>
                <button type="button" className="btn btn-secondary" onClick={() => removeReason('disputeReasons', i)}>
                  ×
                </button>
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              alignItems: 'center',
              marginTop: 8,
              marginBottom: 8,
              padding: '12px 14px',
              background: 'var(--gray-50)',
              borderRadius: 10,
              border: '1px solid var(--gray-200)',
            }}
          >
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ minWidth: 200 }}>
              {saving ? 'Saving…' : 'Save cancel & dispute settings'}
            </button>
          </div>
        </form>

        <hr style={{ margin: '28px 0' }} />

        <h2 style={{ fontSize: 18 }}>Admin tools</h2>
        {toolMsg ? (
          <div className="alert alert-success" style={{ marginBottom: 12 }}>
            {toolMsg}
          </div>
        ) : null}

        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, marginTop: 0 }}>Cancel a job</h3>
          <p style={{ fontSize: 13, color: 'var(--gray-600)' }}>
            Use the job&apos;s MongoDB <code>_id</code> from the admin jobs list. Bank jobs get wallet credit;
            optional rider fine uses the amounts above.
          </p>
          <div className="form-group">
            <label>Job id</label>
            <input value={jobId} onChange={(e) => setJobId(e.target.value)} placeholder="Job _id" />
          </div>
          <div className="form-group">
            <label>Reason</label>
            <select value={cancelReasonId} onChange={(e) => setCancelReasonId(e.target.value)}>
              {(cfg.cancelReasons || []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
              <option value="admin_cancel">Admin cancellation</option>
            </select>
          </div>
          <div className="form-group">
            <label>Note</label>
            <input value={cancelNote} onChange={(e) => setCancelNote(e.target.value)} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <input
              type="checkbox"
              checked={applyRiderFine}
              onChange={(e) => setApplyRiderFine(e.target.checked)}
            />
            Apply rider fine (if a rider was on the job, bank only)
          </label>
          <button type="button" className="btn btn-primary" disabled={toolBusy} onClick={adminCancel}>
            {toolBusy ? '…' : 'Cancel job'}
          </button>
        </div>

        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, marginTop: 0 }}>Credit customer wallet</h3>
          <div className="form-group">
            <label>Customer user id</label>
            <input value={customerId} onChange={(e) => setCustomerId(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Amount (₦, positive grant / negative reduce)</label>
            <input
              type="number"
              value={customerAmount}
              onChange={(e) => setCustomerAmount(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Narration</label>
            <input
              value={customerNarration}
              onChange={(e) => setCustomerNarration(e.target.value)}
              placeholder="Shows in wallet history"
            />
          </div>
          <button type="button" className="btn btn-primary" disabled={toolBusy} onClick={creditCustomer}>
            Apply customer credit
          </button>
        </div>

        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, marginTop: 0 }}>Credit rider available balance</h3>
          <div className="form-group">
            <label>Rider user id</label>
            <input value={riderId} onChange={(e) => setRiderId(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Amount (₦, positive only)</label>
            <input type="number" min={1} value={riderAmount} onChange={(e) => setRiderAmount(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Narration</label>
            <input
              value={riderNarration}
              onChange={(e) => setRiderNarration(e.target.value)}
              placeholder="Shows in earnings ledger"
            />
          </div>
          <button type="button" className="btn btn-primary" disabled={toolBusy} onClick={creditRider}>
            Apply rider credit
          </button>
        </div>
      </div>
    </div>
  );
};

export default CancelDisputeSettings;
