import React, { useEffect, useState } from 'react';
import AdminNavbar from '../../components/AdminNavbar';
import UserSearchSelect from '../../components/UserSearchSelect';
import JobSearchSelect from '../../components/JobSearchSelect';
import api from '../../services/api';

const AdminCredits = () => {
  const [toolBusy, setToolBusy] = useState(false);
  const [toolMsg, setToolMsg] = useState('');

  const [jobId, setJobId] = useState('');
  const [cancelReasonId, setCancelReasonId] = useState('admin_cancel');
  const [cancelNote, setCancelNote] = useState('');
  const [applyRiderFine, setApplyRiderFine] = useState(false);
  const [cancelReasons, setCancelReasons] = useState([]);

  const [customerId, setCustomerId] = useState('');
  const [customerAmount, setCustomerAmount] = useState('');
  const [customerNarration, setCustomerNarration] = useState('');

  const [riderId, setRiderId] = useState('');
  const [riderAmount, setRiderAmount] = useState('');
  const [riderNarration, setRiderNarration] = useState('');

  const [clearCustomerId, setClearCustomerId] = useState('');
  const [creditClearBusy, setCreditClearBusy] = useState(false);
  const [creditClearMsg, setCreditClearMsg] = useState('');

  const [balRiderId, setBalRiderId] = useState('');
  const [balMerchantId, setBalMerchantId] = useState('');
  const [balBusy, setBalBusy] = useState(false);
  const [balMsg, setBalMsg] = useState('');
  const [includePending, setIncludePending] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/api/settings');
        const reasons = res.data?.settings?.cancelAndDispute?.cancelReasons;
        if (Array.isArray(reasons) && reasons.length) {
          setCancelReasons(reasons.filter((r) => r.active !== false));
          setCancelReasonId(reasons[0].id);
        }
      } catch (_) {
        /* defaults */
      }
    })();
  }, []);

  const adminCancel = async () => {
    if (!jobId.trim()) {
      setToolMsg('Select a job');
      return;
    }
    setToolBusy(true);
    setToolMsg('');
    try {
      const res = await api.post(`/api/admin/jobs/${jobId.trim()}/cancel`, {
        reasonId: cancelReasonId || 'admin_cancel',
        note: cancelNote || '',
        applyRiderFine: !!applyRiderFine,
      });
      setToolMsg(res.data.message || 'Job cancelled');
    } catch (e) {
      setToolMsg(e.response?.data?.message || e.message || 'Cancel failed');
    } finally {
      setToolBusy(false);
    }
  };

  const creditCustomer = async () => {
    if (!customerId.trim() || customerAmount === '' || customerAmount == null) {
      setToolMsg('Select a customer and enter amount');
      return;
    }
    setToolBusy(true);
    setToolMsg('');
    try {
      const res = await api.post(`/api/admin/customers/${customerId.trim()}/wallet-credit`, {
        amount: Number(customerAmount),
        narration: customerNarration || 'System credit',
      });
      setToolMsg(
        `${res.data.message || 'Credit applied'}. Balance ₦${Number(
          res.data.walletCreditBalance || 0
        ).toLocaleString()}`
      );
    } catch (e) {
      setToolMsg(e.response?.data?.message || e.message || 'Credit failed');
    } finally {
      setToolBusy(false);
    }
  };

  const creditRider = async () => {
    if (!riderId.trim() || !riderAmount) {
      setToolMsg('Select a rider and enter amount');
      return;
    }
    setToolBusy(true);
    setToolMsg('');
    try {
      const res = await api.post(`/api/admin/riders/${riderId.trim()}/earnings-credit`, {
        amount: Number(riderAmount),
        narration: riderNarration || 'System earnings credit',
      });
      setToolMsg(
        `${res.data.message || 'Credit applied'}. Available ₦${Number(
          res.data.availableBalance || 0
        ).toLocaleString()}`
      );
    } catch (e) {
      setToolMsg(e.response?.data?.message || e.message || 'Credit failed');
    } finally {
      setToolBusy(false);
    }
  };

  return (
    <div>
      <AdminNavbar />
      <div className="container" style={{ padding: '24px 16px', maxWidth: 720 }}>
        <h1 style={{ fontSize: 22, marginBottom: 8 }}>Credits & admin cancel</h1>
        <p style={{ color: 'var(--gray-600)', fontSize: 14, marginBottom: 20 }}>
          Credit wallets, clear balances, and cancel jobs.
        </p>

        {toolMsg ? (
          <div
            className="alert"
            style={{
              marginBottom: 12,
              padding: 12,
              borderRadius: 8,
              background: toolMsg.toLowerCase().includes('fail') ? '#fee2e2' : '#dcfce7',
            }}
          >
            {toolMsg}
          </div>
        ) : null}

        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, marginTop: 0 }}>Cancel job</h3>
          <JobSearchSelect label="Job" value={jobId} onChange={setJobId} />
          <div className="form-group">
            <label>Reason</label>
            <select value={cancelReasonId} onChange={(e) => setCancelReasonId(e.target.value)}>
              {(cancelReasons.length
                ? cancelReasons
                : [{ id: 'admin_cancel', label: 'System cancel' }]
              ).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label || r.id}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Note (optional)</label>
            <input value={cancelNote} onChange={(e) => setCancelNote(e.target.value)} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 14 }}>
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
          <UserSearchSelect
            label="Customer"
            roleFilter="customer"
            value={customerId}
            onChange={setCustomerId}
            placeholder="Search customer by name or email…"
          />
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
          <UserSearchSelect
            label="Rider"
            roleFilter="rider"
            value={riderId}
            onChange={setRiderId}
            placeholder="Search rider by name or email…"
          />
          <div className="form-group">
            <label>Amount (₦, positive only)</label>
            <input
              type="number"
              min={1}
              value={riderAmount}
              onChange={(e) => setRiderAmount(e.target.value)}
            />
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

        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, marginTop: 0 }}>Clear wallet credits</h3>
          <p style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 0 }}>
            Clear remaining non-withdrawable credit for one customer or all customers.
          </p>
          <UserSearchSelect
            label="Customer (for single clear)"
            roleFilter="customer"
            value={clearCustomerId}
            onChange={setClearCustomerId}
            placeholder="Search customer by name or email…"
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={creditClearBusy || !clearCustomerId.trim()}
              onClick={async () => {
                if (!window.confirm('Clear all remaining wallet credit for this customer?')) return;
                setCreditClearBusy(true);
                setCreditClearMsg('');
                try {
                  const res = await api.post(
                    `/api/admin/customers/${clearCustomerId.trim()}/credits/clear`,
                    { reason: 'admin_clear' }
                  );
                  setCreditClearMsg(res.data.message || 'Cleared');
                } catch (err) {
                  setCreditClearMsg(err.response?.data?.message || err.message || 'Clear failed');
                } finally {
                  setCreditClearBusy(false);
                }
              }}
            >
              Clear this customer
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
              disabled={creditClearBusy}
              onClick={async () => {
                if (
                  !window.confirm(
                    'Clear remaining wallet credit for ALL customers? This cannot be undone.'
                  )
                )
                  return;
                setCreditClearBusy(true);
                setCreditClearMsg('');
                try {
                  const res = await api.post('/api/admin/customers/credits/clear-all', {
                    reason: 'admin_clear_all',
                  });
                  setCreditClearMsg(res.data.message || 'Cleared all');
                } catch (err) {
                  setCreditClearMsg(err.response?.data?.message || err.message || 'Clear-all failed');
                } finally {
                  setCreditClearBusy(false);
                }
              }}
            >
              Clear all customer credits
            </button>
          </div>
          {creditClearMsg ? (
            <p style={{ fontSize: 13, marginTop: 10, color: 'var(--gray-700)' }}>{creditClearMsg}</p>
          ) : null}
        </div>

        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, marginTop: 0 }}>Clear rider dashboard balances</h3>
          <p style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 0 }}>
            Zeros available balance and total earned for one rider or all riders (admin only). Optional pending clearance.
          </p>
          <UserSearchSelect
            label="Rider"
            roleFilter="rider"
            value={balRiderId}
            onChange={setBalRiderId}
            placeholder="Search rider by name or email…"
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 14 }}>
            <input
              type="checkbox"
              checked={includePending}
              onChange={(e) => setIncludePending(e.target.checked)}
            />
            Also clear pending clearance
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={balBusy || !balRiderId.trim()}
              onClick={async () => {
                if (!window.confirm('Clear this rider’s available balance?')) return;
                setBalBusy(true);
                setBalMsg('');
                try {
                  const res = await api.post(`/api/admin/riders/${balRiderId.trim()}/balances/clear`, {
                    includePending,
                  });
                  setBalMsg(res.data.message || 'Cleared');
                } catch (e) {
                  setBalMsg(e.response?.data?.message || e.message || 'Failed');
                } finally {
                  setBalBusy(false);
                }
              }}
            >
              Clear this rider
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
              disabled={balBusy}
              onClick={async () => {
                if (!window.confirm('Clear available balances for ALL riders?')) return;
                setBalBusy(true);
                setBalMsg('');
                try {
                  const res = await api.post('/api/admin/riders/balances/clear-all', {
                    includePending,
                  });
                  setBalMsg(res.data.message || 'Cleared all riders');
                } catch (e) {
                  setBalMsg(e.response?.data?.message || e.message || 'Failed');
                } finally {
                  setBalBusy(false);
                }
              }}
            >
              Clear all riders
            </button>
          </div>
          {balMsg ? <p style={{ fontSize: 13, marginTop: 10 }}>{balMsg}</p> : null}
        </div>

        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, marginTop: 0 }}>Clear merchant dashboard balances</h3>
          <p style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 0 }}>
            Zeros available balance for one merchant or all merchants (admin only).
          </p>
          <UserSearchSelect
            label="Merchant"
            roleFilter="merchant"
            value={balMerchantId}
            onChange={setBalMerchantId}
            placeholder="Search merchant by name or email…"
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={balBusy || !balMerchantId.trim()}
              onClick={async () => {
                if (!window.confirm('Clear this merchant’s available balance?')) return;
                setBalBusy(true);
                setBalMsg('');
                try {
                  const res = await api.post(
                    `/api/admin/merchants/${balMerchantId.trim()}/balances/clear`,
                    { includePending }
                  );
                  setBalMsg(res.data.message || 'Cleared');
                } catch (e) {
                  setBalMsg(e.response?.data?.message || e.message || 'Failed');
                } finally {
                  setBalBusy(false);
                }
              }}
            >
              Clear this merchant
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
              disabled={balBusy}
              onClick={async () => {
                if (!window.confirm('Clear available balances for ALL merchants?')) return;
                setBalBusy(true);
                setBalMsg('');
                try {
                  const res = await api.post('/api/admin/merchants/balances/clear-all', {
                    includePending,
                  });
                  setBalMsg(res.data.message || 'Cleared all merchants');
                } catch (e) {
                  setBalMsg(e.response?.data?.message || e.message || 'Failed');
                } finally {
                  setBalBusy(false);
                }
              }}
            >
              Clear all merchants
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminCredits;
