import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { uploadImage } from '../../services/upload';
import AdminNavbar from '../../components/AdminNavbar';
import { useBranding } from '../../context/BrandingContext';
import KycReview from './KycReview';
import SecurityDesk from './SecurityDesk';
import ManagersDesk from './ManagersDesk';
import { BarChart, HorizontalBars, ChangeBadge } from '../../components/admin/KpiCharts';
import JobMediaGallery from '../../components/JobMediaGallery';

const TABS = ['overview', 'payment', 'riders', 'merchants', 'customers', 'kyc', 'security', 'managers', 'jobs', 'disputes', 'finance', 'withdrawals', 'notify', 'email', 'reports', 'settings'];

const AdminDashboard = () => {
  const { user, logout } = useAuth();
  const isManager = user?.role === 'manager';
  const isAdmin = user?.role === 'admin';
  const [staffPerms, setStaffPerms] = useState(null);
  const { refreshBranding } = useBranding();
  const [stats, setStats] = useState(null);
  const [riders, setRiders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [finance, setFinance] = useState({ riders: [], totals: {}, series: [], compare: null, withdrawHistory: [], period: null });
  const [templates, setTemplates] = useState([]);
  const [report, setReport] = useState(null);
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [bankForm, setBankForm] = useState({ accountName: '', accountNumber: '', bankName: '' });
  const [commissionPct, setCommissionPct] = useState(15);
  const [platformName, setPlatformName] = useState('ZumaDash');
  const [logoUrl, setLogoUrl] = useState('');
  const [priceBands, setPriceBands] = useState(null);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [mapBookingEnabled, setMapBookingEnabled] = useState(false);
  const [mapStackDefault, setMapStackDefault] = useState('tomtom_osrm_hybrid');
  const [withdrawalFrequency, setWithdrawalFrequency] = useState('anytime');
  const [merchantSelfDeliveryCommissionPercent, setMerchantSelfDeliveryCommissionPercent] = useState(7.5);
  const [etaCalibration, setEtaCalibration] = useState(1.75);
  const [mapPricing, setMapPricing] = useState({ baseFare: 500, ratePerKm: 200, includedKm: 2, minimumFare: 800 });
  const [vatPercent, setVatPercent] = useState(0);
  const [allIndepPct, setAllIndepPct] = useState('');
  const [allMerchPct, setAllMerchPct] = useState('');
  const [riderMarkerUrl, setRiderMarkerUrl] = useState('');
  const [messagingProvider, setMessagingProvider] = useState('bird');
  const [emailProvider, setEmailProvider] = useState('bird');
  const [requireWhatsappForLogin, setRequireWhatsappForLogin] = useState(true);
  const [maxSessions, setMaxSessions] = useState(2);
  const [maxLoginAttempts, setMaxLoginAttempts] = useState(5);
  const [lockoutMinutes, setLockoutMinutes] = useState(10);
  const [fraudAutoFreezeScore, setFraudAutoFreezeScore] = useState(25);
  const [notifyForm, setNotifyForm] = useState({ audience: 'all_customers', title: '', message: '' });
  const [emailForm, setEmailForm] = useState({ audience: 'all_customers', subject: '', html: '', templateId: '' });
  const [tplForm, setTplForm] = useState({ name: '', subject: '', body: '', signature: '', category: 'general' });
  const [notifySending, setNotifySending] = useState(false);
  const [emailSending, setEmailSending] = useState(false);
  const [payAmount, setPayAmount] = useState({});
  const [reportDays, setReportDays] = useState(30);
  const [reportSegment, setReportSegment] = useState('all');
  const [financeDays, setFinanceDays] = useState(30);
  const [financePeriod, setFinancePeriod] = useState(''); // today|week|month|year or ''
  const [reportPeriod, setReportPeriod] = useState('');
  const [deleteJobCode, setDeleteJobCode] = useState('');
  const [deleteVatCode, setDeleteVatCode] = useState('');
  const [customYear, setCustomYear] = useState(String(new Date().getFullYear()));
  const [customMonth, setCustomMonth] = useState('');
  const [customDay, setCustomDay] = useState('');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [audienceUsers, setAudienceUsers] = useState([]);
  const [notifyUserId, setNotifyUserId] = useState('');
  const [emailUserId, setEmailUserId] = useState('');
  const [exportBusy, setExportBusy] = useState(false);
  const [exportFrom, setExportFrom] = useState('');
  const [exportTo, setExportTo] = useState('');
  const [pendingTransfers, setPendingTransfers] = useState([]);
  const [pendingClearances, setPendingClearances] = useState([]);
  const [clearanceCards, setClearanceCards] = useState([]);
  const [jobsListMode, setJobsListMode] = useState('all'); // all | solo | grouped
  const [jobsSearch, setJobsSearch] = useState('');
  const [pendingWithdraws, setPendingWithdraws] = useState([]);
  const [bankKycList, setBankKycList] = useState([]);
  const [commissionSettlements, setCommissionSettlements] = useState([]);
  const [commissionPayments, setCommissionPayments] = useState([]);
  const [paymentSubTab, setPaymentSubTab] = useState('transfers'); // transfers | clearances | withdraws | bank | settlements | guestHolds
  const [guestHolds, setGuestHolds] = useState([]);
  const [timelineJob, setTimelineJob] = useState(null);
  const [riderDetail, setRiderDetail] = useState(null);
  const [merchants, setMerchants] = useState([]);
  const [merchantDetail, setMerchantDetail] = useState(null);
  const [customerDetail, setCustomerDetail] = useState(null);
  const [riderSearch, setRiderSearch] = useState('');
  const [merchantSearch, setMerchantSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [trustEdit, setTrustEdit] = useState('');

  const fetchData = async () => {
    try {
      const [statsRes, ridersRes, jobsRes, settingsRes, customersRes, disputesRes, financeRes, tplRes] =
        await Promise.all([
          api.get('/api/admin/dashboard'),
          api.get('/api/admin/riders'),
          api.get('/api/admin/jobs'),
          api.get('/api/settings'),
          api.get('/api/admin/customers'),
          api.get('/api/admin/disputes'),
          api.get(`/api/admin/finance?days=${financeDays || 30}${financePeriod ? `&period=${financePeriod}` : ''}`),
          api.get('/api/admin/email-templates').catch(() => ({ data: { templates: [] } })),
        ]);
      setStats(statsRes.data.stats);
      setRiders(ridersRes.data.riders || []);
      setJobs(jobsRes.data.jobs || []);
      setCustomers(customersRes.data.customers || []);
      setDisputes(disputesRes.data.jobs || []);
      setFinance({
        riders: financeRes.data.riders || [],
        totals: financeRes.data.totals || {},
        series: financeRes.data.series || [],
        compare: financeRes.data.compare || null,
        withdrawHistory: financeRes.data.withdrawHistory || [],
        period: financeRes.data.period || null,
        vatRows: financeRes.data.vatRows || [],
        periodDays: financeRes.data.periodDays,
      });
      setTemplates(tplRes.data.templates || []);
      try {
        const mres = await api.get('/api/admin/merchants');
        setMerchants(mres.data.merchants || []);
      } catch (_) {
        setMerchants([]);
      }
      try {
        const pt = await api.get('/api/admin/payment-desk/pending-transfers');
        setPendingTransfers(pt.data.jobs || []);
      } catch (_) {
        setPendingTransfers([]);
      }
      try {
        const pc = await api.get('/api/admin/payment-desk/pending-clearances');
        setPendingClearances(pc.data.jobs || []);
        setClearanceCards(
          Array.isArray(pc.data.clearanceCards) && pc.data.clearanceCards.length
            ? pc.data.clearanceCards
            : pc.data.jobs || []
        );
      } catch (_) {
        setPendingClearances([]);
        setClearanceCards([]);
      }
      try {
        const pw = await api.get('/api/admin/payment-desk/withdraws?status=pending');
        setPendingWithdraws(pw.data.withdraws || []);
      } catch (_) {
        setPendingWithdraws([]);
      }
      try {
        const bk = await api.get('/api/admin/riders/bank-kyc?status=submitted');
        setBankKycList(bk.data.riders || []);
      } catch (_) {
        setBankKycList([]);
      }
      try {
        const cs = await api.get('/api/admin/payment-desk/commission-settlements');
        try {
          const gh = await api.get('/api/admin/guest-booking-holds?status=open');
          setGuestHolds(gh.data.holds || []);
        } catch (_) {
          setGuestHolds([]);
        }

        setCommissionSettlements(cs.data.settlements || []);
        try {
          const cp = await api.get('/api/admin/payment-desk/commission-payments');
          setCommissionPayments(cp.data.payments || []);
        } catch (_) {
          setCommissionPayments([]);
        }
      } catch (_) {
        setCommissionSettlements([]);
      }
      const s = settingsRes.data.settings;
      if (s) {
        if (s.bankDetails) setBankForm({ accountName: s.bankDetails.accountName || '', accountNumber: s.bankDetails.accountNumber || '', bankName: s.bankDetails.bankName || '' });
        if (s.commissionPercentage) setCommissionPct(s.commissionPercentage);
        if (s.platformName) setPlatformName(s.platformName);
        if (s.logoUrl || s.platformLogo) setLogoUrl(s.logoUrl || s.platformLogo || '');
        if (s.priceBands) setPriceBands(JSON.parse(JSON.stringify(s.priceBands)));
        setMapBookingEnabled(!!s.mapBookingEnabled);
        setWithdrawalFrequency(['daily','weekly','anytime'].includes(s.withdrawalFrequency) ? s.withdrawalFrequency : 'anytime');
        setMapStackDefault(['tomtom_full','tomtom_osrm_hybrid','osrm_osm','osm_tomtom_routing'].includes(s.mapStackDefault) ? s.mapStackDefault : 'tomtom_osrm_hybrid');
        setMerchantSelfDeliveryCommissionPercent(
          s.merchantOwnGoodsCommissionPercent ?? s.merchantSelfDeliveryCommissionPercent ?? 7.5
        );
        if (s.etaCalibration != null) setEtaCalibration(s.etaCalibration);
        if (s.mapPricing) setMapPricing({
          baseFare: s.mapPricing.baseFare ?? 500,
          ratePerKm: s.mapPricing.ratePerKm ?? 200,
          includedKm: s.mapPricing.includedKm ?? 2,
          minimumFare: s.mapPricing.minimumFare ?? 800,
        });
        setVatPercent(s.vatPercent != null ? s.vatPercent : 0);
        setAllIndepPct(s.allIndependentsCommissionPercent != null ? s.allIndependentsCommissionPercent : '');
        setAllMerchPct(s.allMerchantsCommissionPercent != null ? s.allMerchantsCommissionPercent : '');
        setRiderMarkerUrl(s.riderMarkerUrl || '');
        setMessagingProvider(s.messagingProvider === 'zoho' ? 'zoho' : 'bird');
        setEmailProvider(s.emailProvider === 'zoho' ? 'zoho' : 'bird');
        setRequireWhatsappForLogin(s.requireWhatsappForLogin !== false);
        setMaxSessions(s.maxSessions ?? 2);
        setMaxLoginAttempts(s.maxLoginAttempts ?? 5);
        setLockoutMinutes(s.lockoutMinutes ?? 10);
        setFraudAutoFreezeScore(s.fraudAutoFreezeScore ?? 25);
      }
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };


  const buildPeriodParams = () => {
    const params = new URLSearchParams();
    // Prefer explicit from/to
    if (customFrom || customTo) {
      if (customFrom) params.set('from', customFrom);
      if (customTo) params.set('to', customTo);
      return params;
    }
    // Year / month / day custom
    if (customYear && (customMonth || customDay || financePeriod === 'custom' || reportPeriod === 'custom' || !financePeriod)) {
      // only when custom mode uses Y/M/D fields
    }
    return params;
  };

  const appendPeriodToParams = (params, period, days) => {
    if (customFrom || customTo) {
      if (customFrom) params.set('from', customFrom);
      if (customTo) params.set('to', customTo);
      return;
    }
    if (period === 'custom' || (!period && (customYear || customMonth || customDay))) {
      if (customYear) params.set('year', customYear);
      if (customMonth) params.set('month', customMonth);
      if (customDay) params.set('day', customDay);
      if (!customYear && !customMonth && !customDay) {
        params.set('days', String(days || 30));
      }
      return;
    }
    if (period) params.set('period', period);
    else params.set('days', String(days || 30));
  };


  const downloadAdminCsv = async () => {
    try {
      const params = new URLSearchParams();
      if (exportFrom) params.set('from', exportFrom);
      if (exportTo) params.set('to', exportTo);
      const res = await api.get(`/api/admin/reports/export-csv?${params.toString()}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `zumadash-admin-export.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      setMessage('CSV export downloaded');
    } catch (e) {
      setMessage(e.response?.data?.message || 'CSV export failed');
    }
  };

  const exportPdf = async () => {
    setExportBusy(true);
    try {
      const params = new URLSearchParams();
      appendPeriodToParams(params, reportPeriod || financePeriod, reportDays || financeDays);
      if (reportSegment) params.set('segment', reportSegment);
      const res = await api.get(`/api/admin/reports/export-pdf?${params.toString()}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `zumadash-admin-report.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      setMessage('PDF export downloaded');
    } catch (e) {
      setMessage(e.response?.data?.message || 'PDF export failed');
    } finally {
      setExportBusy(false);
    }
  };

  const loadFinance = async (days = financeDays, period = financePeriod) => {
    try {
      const params = new URLSearchParams();
      appendPeriodToParams(params, period, days);
      const res = await api.get(`/api/admin/finance?${params.toString()}`);
      setFinance({
        riders: res.data.riders || [],
        totals: res.data.totals || {},
        series: res.data.series || [],
        compare: res.data.compare || null,
        withdrawHistory: res.data.withdrawHistory || [],
        period: res.data.period || null,
        vatRows: res.data.vatRows || [],
        periodDays: res.data.periodDays || days,
      });
    } catch (err) {
      setMessage(err.response?.data?.message || 'Finance load failed');
    }
  };

  const loadReport = async (days = reportDays, segment = reportSegment, period = reportPeriod) => {
    try {
      const res = await (async () => {
        const params = new URLSearchParams();
        appendPeriodToParams(params, period, days);
        params.set('segment', segment || 'all');
        return api.get(`/api/admin/reports?${params.toString()}`);
      })();
      setReport(res.data);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Report failed');
    }
  };

  useEffect(() => { fetchData(); }, []);
  useEffect(() => { if (tab === 'reports') loadReport(reportDays, reportSegment, reportPeriod); }, [tab, reportDays, reportSegment, reportPeriod]);
  useEffect(() => { if (tab === 'finance' || tab === 'withdrawals') loadFinance(financeDays, financePeriod); }, [tab, financeDays, financePeriod]);

  useEffect(() => {
    api.get('/api/admin/me/permissions')
      .then((res) => setStaffPerms(res.data.permissions || null))
      .catch(() => setStaffPerms(null));
  }, []);

  const can = (key) => {
    if (isAdmin) return true;
    if (!isManager) return false;
    if (staffPerms && staffPerms[key] === true) return true;
    if (staffPerms && staffPerms[key] === false) return false;
    // Elevated defaults off unless explicitly granted
    if (
      key === 'settings' ||
      key === 'documentDelete' ||
      key === 'documentDownload' ||
      key === 'dataTools' ||
      key === 'managersTab' ||
      key === 'managers'
    ) {
      return false;
    }
    return true;
  };
  const canDownloadDocs = isAdmin || can('documentDownload');
  const canDeleteDocs = isAdmin || can('documentDelete');

  const visibleTabs = TABS.filter((t) => {
    if (t === 'managers') return isAdmin || can('managersTab');
    if (t === 'settings') return can('settings');
    if (t === 'withdrawals') return can('withdrawals') || can('finance');
    return can(t);
  });

  const verifyRider = async (id, action) => {
    try {
      await api.put(`/api/admin/riders/${id}/verify`, { action });
      setMessage(`Rider ${action}d`);
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const verifyMerchant = async (id, action) => {
    try {
      await api.put(`/api/admin/merchants/${id}/verify`, { action });
      setMessage(`Merchant ${action}d`);
      setMerchantDetail(null);
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const openMerchantDetail = async (id) => {
    try {
      const res = await api.get(`/api/admin/merchants/${id}`);
      setMerchantDetail(res.data);
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
    const sendMerchantDigests = async () => {
    try {
      const res = await api.post('/api/admin/merchant-digests/send');
      setMessage(res.data.message || 'Digests sent');
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const approveMerchantBank = async (id, action) => {
    const reason = action === 'reject' ? (window.prompt('Reason:') || 'Rejected') : '';
    try {
      await api.put(`/api/admin/merchants/${id}/bank-kyc`, { action, reason });
      setMessage(`Merchant bank ${action}d`);
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const approveMerchantFleet = async (id) => {
    try {
      const res = await api.put(`/api/admin/merchants/${id}/approve-fleet`);
      setMessage(res.data.message || 'Fleet bikes approved');
      setMerchantDetail(null);
      fetchData();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to approve fleet');
    }
  };
  const rejectMerchantFleet = async (id) => {
    const note = window.prompt('Rejection reason (optional):') || '';
    try {
      const res = await api.put(`/api/admin/merchants/${id}/reject-fleet`, { note });
      setMessage(res.data.message || 'Fleet request rejected');
      setMerchantDetail(null);
      fetchData();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to reject fleet');
    }
  };
  const freezeRider = async (id, freeze) => {
    try {
      await api.put(`/api/admin/riders/${id}/freeze`, { freeze });
      setMessage(freeze ? 'Rider frozen' : 'Rider unfrozen');
      fetchData();
      if (riderDetail && String(riderDetail._id) === String(id)) {
        setRiderDetail((d) => (d ? { ...d, isFrozen: freeze } : d));
      }
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const freezeCustomer = async (id, freeze) => {
    try {
      await api.put(`/api/admin/customers/${id}/freeze`, { freeze });
      setMessage(freeze ? 'Customer frozen' : 'Customer unfrozen');
      fetchData();
      setCustomerDetail((d) => (d && String(d._id) === String(id) ? { ...d, isFrozen: freeze } : d));
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const freezeJob = async (id, freeze) => {
    try {
      await api.put(`/api/admin/jobs/${id}/freeze`, { freeze, reason: freeze ? 'Frozen by admin' : '' });
      setMessage(freeze ? 'Job frozen' : 'Job unfrozen');
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const disputeAction = async (id, action) => {
    const note = window.prompt('Note (optional):') || '';
    let amount;
    if (action === 'resolve_partial') {
      const raw = window.prompt('Partial amount to pay rider (₦):');
      amount = Number(raw);
      if (!amount || amount <= 0) {
        setMessage('Partial resolve needs a positive amount');
        return;
      }
    }
    if (action === 'resolve_requeue') {
      if (!window.confirm('Requeue this job for new offers? Current rider will be unassigned.')) return;
    }
    try {
      const res = await api.put(`/api/admin/jobs/${id}/dispute`, { action, note, amount });
      setMessage(res.data.message || 'Dispute updated');
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const markCommission = async (riderId) => {
    const amount = Number(payAmount[riderId] || 0);
    if (!amount) return setMessage('Enter amount');
    try {
      await api.put(`/api/admin/riders/${riderId}/commission`, { amountPaid: amount });
      setMessage('Commission recorded');
      setPayAmount((p) => ({ ...p, [riderId]: '' }));
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };

  // NOW-4: settle all commission for a rider
  const settleAllCommission = async (riderId, riderName) => {
    if (!window.confirm(`Settle ALL commission owed for ${riderName || 'this rider'}?`)) return;
    try {
      const res = await api.put(`/api/admin/riders/${riderId}/commission`, { settleAll: true, note: 'Settle all from admin finance' });
      setMessage(res.data.message || 'All commission settled');
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };

  // NOW-1: approve / reject bank transfer
  const settleCommissionPayment = async (id) => {
    if (!window.confirm('Settle this commission payment? This reduces the rider\'s commission owed and marks it paid.')) return;
    try {
      const res = await api.put(`/api/admin/payment-desk/commission-payments/${id}/settle`);
      setMessage(res.data.message || 'Commission settled');
      fetchData();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Settle failed');
    }
  };
  const reviewCommissionPay = async (id, action) => {
    const note = action === 'reject' ? (window.prompt('Rejection reason:') || 'Rejected') : '';
    try {
      const res = await api.put(`/api/admin/payment-desk/commission-payments/${id}`, { action, note });
      setMessage(res.data.message || `Commission payment ${action}d`);
      fetchData();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed');
    }
  };
  const approvePayment = async (jobId) => {
    try {
      const res = await api.put(`/api/admin/jobs/${jobId}/approve-payment`, { note: 'Approved from Payment desk' });
      setMessage(res.data.message || 'Payment approved');
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const rejectPayment = async (jobId) => {
    const reason = window.prompt('Rejection reason (shown to customer):') || 'Bank transfer not verified';
    try {
      const res = await api.put(`/api/admin/jobs/${jobId}/reject-payment`, { note: reason });
      setMessage(res.data.message || 'Payment rejected');
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };

  const approveClearance = async (jobId) => {
    try {
      const res = await api.put(`/api/admin/jobs/${jobId}/approve-clearance`, {});
      setMessage(res.data.message || 'Clearance approved');
      setTimelineJob(null);
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const rejectClearance = async (jobId) => {
    const reason = window.prompt('Reason (optional):') || 'Clearance rejected';
    const openDispute = window.confirm('Also open dispute?');
    try {
      const res = await api.put(`/api/admin/jobs/${jobId}/reject-clearance`, { note: reason, openDispute });
      setMessage(res.data.message || 'Clearance rejected');
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  
  const cancelJobAdmin = async (id) => {
    const reason = window.prompt('Cancel reason (e.g. outside service corridor)') || 'Cancelled by admin';
    try {
      await api.put(`/api/admin/jobs/${id}/cancel`, { reason });
      setMessage('Job cancelled');
      load();
    } catch (e) {
      setMessage(e.response?.data?.message || 'Cancel failed');
    }
  };

  const purgeDataCategory = async (category) => {
    if (!window.confirm(`Delete ALL data in category "${category}"? This cannot be undone.`)) return;
    try {
      const res = await api.delete('/api/admin/data-category', { data: { category } });
      setMessage(res.data.message || 'Category cleared');
    } catch (e) {
      setMessage(e.response?.data?.message || 'Purge failed');
    }
  };

  const deleteAllJobs = async () => {
    if (!window.confirm('Delete ALL jobs in the database? This cannot be undone.')) return;
    if (!window.confirm('Final confirmation: permanently delete every delivery job?')) return;
    try {
      const res = await api.delete('/api/admin/jobs/all');
      setMessage(res.data.message || 'All jobs deleted');
      const jobsRes = await api.get('/api/admin/jobs');
      // refresh local jobs if held in state — overview reload
      window.location.reload();
    } catch (e) {
      setMessage(e.response?.data?.message || 'Delete all jobs failed');
    }
  };

  const deleteJobByCode = async () => {
    const code = (deleteJobCode || '').trim();
    if (!code) {
      setMessage('Enter a job ID');
      return;
    }
    if (!window.confirm(`Delete job ${code}? This cannot be undone.`)) return;
    try {
      const res = await api.delete(`/api/admin/jobs/by-code/${encodeURIComponent(code)}`);
      setMessage(res.data.message || 'Job deleted');
      setDeleteJobCode('');
    } catch (e) {
      setMessage(e.response?.data?.message || 'Delete job failed');
    }
  };

  const deleteVatAll = async () => {
    if (!window.confirm('Clear VAT amount on ALL jobs that have VAT?')) return;
    try {
      const res = await api.delete('/api/admin/vat/all');
      setMessage(res.data.message || 'VAT cleared');
      loadFinance(financeDays, financePeriod);
      loadReport(reportDays, reportSegment, reportPeriod);
    } catch (e) {
      setMessage(e.response?.data?.message || 'Clear VAT failed');
    }
  };

  const deleteVatByCode = async () => {
    const code = (deleteVatCode || '').trim();
    if (!code) {
      setMessage('Enter a job ID to clear its VAT');
      return;
    }
    if (!window.confirm(`Clear VAT on job ${code}?`)) return;
    try {
      const res = await api.delete(`/api/admin/vat/by-job/${encodeURIComponent(code)}`);
      setMessage(res.data.message || 'VAT cleared');
      setDeleteVatCode('');
      loadFinance(financeDays, financePeriod);
      loadReport(reportDays, reportSegment, reportPeriod);
    } catch (e) {
      setMessage(e.response?.data?.message || 'Clear VAT failed');
    }
  };

  const markWithdrawPaid = async (id) => {
    const ref = window.prompt('Payment reference (optional):') || '';
    try {
      const res = await api.put(`/api/admin/withdraws/${id}/mark-paid`, { paymentReference: ref });
      setMessage(res.data.message || 'Marked paid');
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const rejectWithdraw = async (id) => {
    const reason = window.prompt('Rejection reason:') || 'Rejected';
    try {
      const res = await api.put(`/api/admin/withdraws/${id}/reject`, { reason });
      setMessage(res.data.message || 'Withdraw rejected');
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const reviewBankKyc = async (riderId, action) => {
    let reason = '';
    if (action === 'reject') reason = window.prompt('Rejection reason:') || 'Rejected';
    try {
      const res = await api.put(`/api/admin/riders/${riderId}/bank-kyc`, { action, reason });
      setMessage(res.data.message || 'Bank KYC updated');
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const openRiderDetail = async (riderId) => {
    try {
      const res = await api.get(`/api/admin/riders/${riderId}`);
      const r = { ...res.data.rider, _stats: res.data.stats };
      setRiderDetail(r);
      setTrustEdit(String(r.trustScore ?? 100));
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to load rider');
    }
  };
  const saveCommissionOverride = async (id, value) => {
    try {
      const res = await api.put(`/api/admin/users/${id}/commission-override`, {
        commissionOverride: value === '' || value === null ? null : Number(value),
      });
      setMessage(res.data.message || 'Override saved');
      openRiderDetail(id);
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const saveTrustScore = async (id) => {
    try {
      const res = await api.put(`/api/admin/riders/${id}/trust-score`, { trustScore: Number(trustEdit) });
      setMessage(res.data.message || 'Trust score updated');
      setRiderDetail((d) => d ? { ...d, trustScore: res.data.trustScore } : d);
      fetchData();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const deleteRiderData = async (id, fields) => {
    if (!window.confirm(`Delete ${fields.join(', ')}?`)) return;
    try {
      await api.delete(`/api/admin/riders/${id}/data`, { data: { fields } });
      setMessage('Data deleted');
      openRiderDetail(id);
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const requestReupload = async (id) => {
    const note = window.prompt('Note for rider:') || 'Please re-upload documents / bike media';
    try {
      await api.put(`/api/admin/riders/${id}/verify`, { action: 'reupload', note });
      setMessage('Re-upload requested');
      setRiderDetail(null);
      fetchData();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed');
    }
  };
  const openJobTimeline = async (jobId) => {
    try {
      const res = await api.get(`/api/admin/jobs/${jobId}`);
      setTimelineJob(res.data.job);
    } catch (err) { setMessage(err.response?.data?.message || 'Failed to load timeline'); }
  };
  const sendNotify = async (e) => {
    e.preventDefault();
    setNotifySending(true);
    try {
      const res = await api.post('/api/admin/notify', { ...notifyForm, userId: notifyUserId || undefined });
      setMessage(res.data.message);
      setNotifyForm({ audience: 'all_customers', title: '', message: '' });
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
    finally { setNotifySending(false); }
  };
  const saveTemplate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/admin/email-templates', tplForm);
      setMessage('Template saved');
      setTplForm({ name: '', subject: '', body: '', signature: '', category: 'general' });
      const res = await api.get('/api/admin/email-templates');
      setTemplates(res.data.templates || []);
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const deleteTemplate = async (id) => {
    try {
      await api.delete(`/api/admin/email-templates/${id}`);
      setTemplates((t) => t.filter((x) => x._id !== id));
      setMessage('Template deleted');
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
  };
  const sendEmail = async (e) => {
    e.preventDefault();
    setEmailSending(true);
    try {
      const res = await api.post('/api/admin/email-send', { ...emailForm, userId: emailUserId || undefined });
      setMessage(res.data.message);
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
    finally { setEmailSending(false); }
  };
  const onLogoFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadImage(file, 'zumadash/branding');
      setLogoUrl(url);
      setMessage('Logo uploaded — click Save Settings to apply');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Logo upload failed');
    }
  };
  const saveSettings = async (e) => {
    e.preventDefault();
    setSettingsSaving(true);
    try {
      await api.put('/api/settings', {
        bankDetails: bankForm,
        commissionPercentage: Number(commissionPct),
        platformName,
        logoUrl,
        platformLogo: logoUrl,
        priceBands,
        mapBookingEnabled,
        mapStackDefault,
        merchantOwnGoodsCommissionPercent: Number(merchantSelfDeliveryCommissionPercent) || 7.5,
        etaCalibration: Number(etaCalibration),
        mapPricing,
        vatPercent: Number(vatPercent) || 0,
        allIndependentsCommissionPercent: allIndepPct === '' ? null : Number(allIndepPct),
        allMerchantsCommissionPercent: allMerchPct === '' ? null : Number(allMerchPct),
        riderMarkerUrl,
        messagingProvider,
        emailProvider,
        requireWhatsappForLogin,
        maxSessions,
        maxLoginAttempts,
        lockoutMinutes,
        fraudAutoFreezeScore,
        withdrawalFrequency,
      });
      setMessage('Settings saved');
      await refreshBranding();
    } catch (err) { setMessage(err.response?.data?.message || 'Failed'); }
    finally { setSettingsSaving(false); }
  };
  const setBand = (zone, size, value) => {
    setPriceBands((prev) => ({
      ...prev,
      [zone]: { ...prev[zone], [size]: Number(value) },
    }));
  };

  const pendingRiders = riders.filter((r) => r.verificationStatus === 'under_review');

  return (
    <div style={{ minHeight: '100vh', background: 'var(--gray-50)' }}>
      <AdminNavbar />

      <div className="container" style={{ padding: '24px 16px', maxWidth: 1000 }}>
        {message && (
          <div style={{ background: '#e0f2fe', color: '#075985', padding: 12, borderRadius: 8, marginBottom: 16, fontSize: 14 }}>
            {message}
            <button onClick={() => setMessage('')} style={{ float: 'right', background: 'none', color: '#075985' }}>✕</button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 6, marginBottom: 24, flexWrap: 'wrap' }}>
          {visibleTabs.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`btn ${tab === t ? 'btn-primary' : 'btn-secondary'}`} style={{ padding: '7px 12px', fontSize: 12, textTransform: 'capitalize' }}>
              {t}
              {t === 'riders' && pendingRiders.length > 0 && <span style={{ background: 'var(--danger)', color: 'white', borderRadius: 10, padding: '1px 6px', fontSize: 11, marginLeft: 4 }}>{pendingRiders.length}</span>}
              {t === 'disputes' && disputes.length > 0 && <span style={{ background: 'var(--danger)', color: 'white', borderRadius: 10, padding: '1px 6px', fontSize: 11, marginLeft: 4 }}>{disputes.length}</span>}
            </button>
          ))}
        </div>

        {loading ? <p style={{ textAlign: 'center', color: 'var(--gray-500)' }}>Loading...</p> : (
          <>
            {tab === 'overview' && stats && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12 }}>
                {[
                  ['Total Jobs', stats.totalJobs], ['Active', stats.activeJobs], ["Today", stats.todaysJobs],
                  ['Riders', stats.totalRiders], ['Pending', stats.pendingRiders], ['Customers', stats.totalCustomers],
                  ['Disputes', stats.openDisputes],
                  ['Merchant jobs', stats.merchantJobsTotal || 0],
                  ['Merchant OK', stats.merchantJobsSuccess || 0],
                  ['Merchant cancelled', stats.merchantJobsFail || 0],
                  ['Guest jobs', stats.guestJobsTotal || 0],
                  ['Guest OK', stats.guestJobsSuccess || 0],
                  ['Guest cancelled', stats.guestJobsFail || 0],
                ].map(([label, value]) => (
                  <div key={label} className="card" style={{ textAlign: 'center', padding: 14 }}>
                    <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--primary)' }}>{value}</div>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{label}</div>
                  </div>
                ))}
              </div>
            )}

            {tab === 'riders' && (
              <div>
                <h2 style={{ fontSize: 16, marginBottom: 12 }}>Pending ({pendingRiders.length})</h2>
                {pendingRiders.map((r) => (
                  <div key={r._id} className="card" style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <strong>{r.name}</strong>
                        <div style={{ fontSize: 13, color: 'var(--gray-500)' }}>{r.email} · {r.phone}</div>
                        <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>NIN: {r.nin || '—'} · {r.riderType || 'individual'}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => openRiderDetail(r._id)}>View docs</button>
                        <button className="btn btn-primary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => verifyRider(r._id, 'approve')}>Approve</button>
                        <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => verifyRider(r._id, 'reject')}>Reject</button>
                      </div>
                    </div>
                  </div>
                ))}
                {!riderDetail && (
                  <>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '20px 0 12px', alignItems: 'center' }}>
                  <h2 style={{ fontSize: 16, margin: 0, flex: '1 1 auto' }}>All riders</h2>
                  <input
                    type="search"
                    value={riderSearch}
                    onChange={(e) => setRiderSearch(e.target.value)}
                    placeholder="Search name or email…"
                    style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--gray-200)', minWidth: 200, flex: '1 1 180px' }}
                  />
                </div>
                {riders
                  .filter((r) => {
                    const q = riderSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      String(r.name || '').toLowerCase().includes(q) ||
                      String(r.email || '').toLowerCase().includes(q) ||
                      String(r.phone || '').toLowerCase().includes(q)
                    );
                  })
                  .map((r) => (
                  <div
                    key={r._id}
                    className="card"
                    role="button"
                    tabIndex={0}
                    onClick={() => openRiderDetail(r._id)}
                    onKeyDown={(e) => { if (e.key === 'Enter') openRiderDetail(r._id); }}
                    style={{ padding: 12, marginBottom: 8, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
                  >
                    <div>
                      <strong style={{ fontSize: 14 }}>{r.name}</strong> <span className="badge badge-info">{r.verificationStatus}</span>
                      {r.isFrozen && <span className="badge badge-danger" style={{ marginLeft: 4 }}>Frozen</span>}
                      <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{r.email} · Owed ₦{(r.commissionOwed || 0).toLocaleString()}</div>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>Open details →</span>
                  </div>
                ))}
                  </>
                )}

                {riderDetail && (
                  <div className="card" style={{ marginTop: 12, border: '2px solid var(--primary)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                      <h3 style={{ fontSize: 16, margin: 0 }}>Rider details · {riderDetail.name}</h3>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => freezeRider(riderDetail._id, !riderDetail.isFrozen)}>
                          {riderDetail.isFrozen ? 'Unfreeze' : 'Freeze'}
                        </button>
                        <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => setRiderDetail(null)}>← Back</button>
                      </div>
                    </div>
                    <div style={{ fontSize: 13, lineHeight: 1.7, marginBottom: 12 }}>
                      <div><strong>Contact:</strong> {riderDetail.email} · {riderDetail.phone}</div>
                      <div><strong>NIN:</strong> {riderDetail.nin || '—'}</div>
                      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '8px 0' }}>
                        {riderDetail.ninPhotoUrl && (
                          canDownloadDocs ? (
                          <a href={riderDetail.ninPhotoUrl} target="_blank" rel="noreferrer">
                            <img src={riderDetail.ninPhotoUrl} alt="NIN" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8 }} />
                            <div style={{ fontSize: 11 }}>NIN photo</div>
                          </a>
                          ) : (
                          <div>
                            <img src={riderDetail.ninPhotoUrl} alt="NIN" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8 }} />
                            <div style={{ fontSize: 11 }}>NIN (no download)</div>
                          </div>
                          )
                        )}
                        {riderDetail.applicationSelfieUrl && (
                          canDownloadDocs ? (
                          <a href={riderDetail.applicationSelfieUrl} target="_blank" rel="noreferrer">
                            <img src={riderDetail.applicationSelfieUrl} alt="Selfie" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8 }} />
                            <div style={{ fontSize: 11 }}>Applicant selfie</div>
                          </a>
                          ) : (
                          <div>
                            <img src={riderDetail.applicationSelfieUrl} alt="Selfie" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8 }} />
                            <div style={{ fontSize: 11 }}>Selfie (no download)</div>
                          </div>
                          )
                        )}
                      </div>
                      <div><strong>Status:</strong> {riderDetail.verificationStatus} {riderDetail.isFrozen ? '· Frozen' : ''}</div>
                      <div><strong>Guarantor:</strong> {riderDetail.guarantor?.name || '—'} · {riderDetail.guarantor?.phone || ''} · {riderDetail.guarantor?.address || ''}</div>
                      {riderDetail.verificationNote && <div style={{ color: 'var(--danger)' }}><strong>Note:</strong> {riderDetail.verificationNote}</div>}
                      <div><strong>Completed jobs:</strong> {riderDetail._stats?.completedJobs ?? '—'}</div>
                      <div style={{ marginTop: 10 }}>
                        <strong>Trust score:</strong> {riderDetail.trustScore ?? 100}
                        <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                          {[1,2,3,4,5].map((i) => (
                            <span key={i} style={{ color: i <= Math.round((riderDetail.trustScore || 0) / 20) ? '#f5a623' : '#e5e7eb', fontSize: 20 }}>★</span>
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: 8, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <input type="number" min={0} max={100} value={trustEdit} onChange={(e) => setTrustEdit(e.target.value)} style={{ width: 80, padding: 6 }} />
                          <button type="button" className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => saveTrustScore(riderDetail._id)}>Save score</button>
                        </div>
                        {!riderDetail.merchantId && (
                          <div style={{ marginTop: 10 }}>
                            <strong>Commission override %</strong> (independent only; blank = tier default)
                            <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                              <input type="number" min={0} max={100} defaultValue={riderDetail.commissionOverride ?? ''} id="rider-c-override" style={{ width: 80, padding: 6 }} />
                              <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => {
                                const el = document.getElementById('rider-c-override');
                                saveCommissionOverride(riderDetail._id, el?.value);
                              }}>Save override</button>
                              <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => saveCommissionOverride(riderDetail._id, null)}>Clear</button>
                            </div>
                          </div>
                        )}
                      </div>
                      <div style={{ marginTop: 10, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => deleteRiderData(riderDetail._id, ['bikePhotos'])} disabled={!canDeleteDocs}>Delete photos</button>
                        <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => deleteRiderData(riderDetail._id, ['documents'])} disabled={!canDeleteDocs} title={!canDeleteDocs ? 'Managers cannot delete documents' : ''}>Delete docs</button>
                        <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => deleteRiderData(riderDetail._id, ['video'])} disabled={!canDeleteDocs}>Delete video</button>
                        <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => deleteRiderData(riderDetail._id, ['profilePhoto'])} disabled={!canDeleteDocs}>Delete profile photo</button>
                      </div>
                    </div>
                    {(riderDetail.bikeDetails || []).map((b, i) => (
                      <div key={i} style={{ marginBottom: 16, paddingTop: 12, borderTop: '1px solid var(--gray-200)' }}>
                        <strong>Bike {i + 1}:</strong> {b.plateNumber} · {b.model} · {b.color}
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                          {(b.photoUrls || (b.photoUrl ? [b.photoUrl] : [])).map((u) => (
                            <a key={u} href={u} target="_blank" rel="noreferrer">
                              <img src={u} alt="" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8 }} />
                            </a>
                          ))}
                        </div>
                        {b.videoUrl && (
                          <video src={b.videoUrl} controls style={{ width: '100%', maxHeight: 220, marginTop: 8, borderRadius: 8 }} />
                        )}
                        <div style={{ marginTop: 8, fontSize: 12 }}>
                          <strong>Bike documents (PDF / files)</strong>
                          {(b.documentUrls || (b.papersUrl ? [b.papersUrl] : [])).length === 0 && (
                            <div style={{ color: 'var(--gray-500)' }}>No documents uploaded</div>
                          )}
                          {(b.documentUrls || (b.papersUrl ? [b.papersUrl] : [])).map((u, di) => (
                            <div key={u} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6, alignItems: 'center' }}>
                              <a href={u} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }}>
                                Open file {di + 1}
                              </a>
                              <a href={u} target="_blank" rel="noreferrer" download style={{ fontWeight: 600, fontSize: 12 }}>
                                Download
                              </a>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button className="btn btn-primary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => { verifyRider(riderDetail._id, 'approve'); setRiderDetail(null); }}>Approve</button>
                      <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => { verifyRider(riderDetail._id, 'reject'); setRiderDetail(null); }}>Reject</button>
                      <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => requestReupload(riderDetail._id)}>Request re-upload</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'merchants' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <h2 style={{ fontSize: 16, margin: 0 }}>Fleet merchants</h2>
                  <button type="button" className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={sendMerchantDigests}>
                    Send daily digests
                  </button>
                </div>
                {!merchantDetail && (
                <>
                <div style={{ marginBottom: 12 }}>
                  <input
                    type="search"
                    value={merchantSearch}
                    onChange={(e) => setMerchantSearch(e.target.value)}
                    placeholder="Search merchant name or email…"
                    style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--gray-200)', width: '100%', maxWidth: 360 }}
                  />
                </div>
                {merchants
                  .filter((m) => {
                    const q = merchantSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      String(m.name || '').toLowerCase().includes(q) ||
                      String(m.email || '').toLowerCase().includes(q) ||
                      String(m.phone || '').toLowerCase().includes(q)
                    );
                  })
                  .map((m) => (
                  <div
                    key={m._id}
                    className="card"
                    role="button"
                    tabIndex={0}
                    onClick={() => openMerchantDetail(m._id)}
                    onKeyDown={(e) => { if (e.key === 'Enter') openMerchantDetail(m._id); }}
                    style={{ marginBottom: 10, padding: 12, cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <strong>{m.name}</strong> <span className="badge badge-info">{m.verificationStatus}</span>
                        <div style={{ fontSize: 13, color: 'var(--gray-500)' }}>{m.email} · {m.phone}</div>
                        <div style={{ fontSize: 12 }}>Bikes applied: {m.fleetApplication?.numberOfBikes || m.bikeDetails?.length || 0}</div>
                        {(m.pendingFleetExpansion || m.fleetApplication?.additionalRequestStatus === 'pending') && (
                          <div style={{ fontSize: 12, color: '#b45309', fontWeight: 600 }}>
                            Additional fleet request pending
                            {m.pendingFleetBikeCount ? ` (${m.pendingFleetBikeCount} bike(s))` : ''}
                          </div>
                        )}
                        {m.merchantBank?.status && m.merchantBank.status !== 'none' && (
                          <div style={{ fontSize: 12 }}>Bank: {m.merchantBank.status}</div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} onClick={(e) => e.stopPropagation()}>
                        <span style={{ fontSize: 12, color: 'var(--gray-500)', alignSelf: 'center' }}>Open details →</span>
                        {m.verificationStatus === 'under_review' && (
                          <>
                            <button className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => verifyMerchant(m._id, 'approve')}>Approve</button>
                            <button className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => verifyMerchant(m._id, 'reject')}>Reject</button>
                          </>
                        )}
                        {m.merchantBank?.status === 'submitted' && (
                          <>
                            <button className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => approveMerchantBank(m._id, 'approve')}>Approve bank</button>
                            <button className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => approveMerchantBank(m._id, 'reject')}>Reject bank</button>
                          </>
                        )}
                        {(m.pendingFleetExpansion ||
                          (m.verificationStatus === 'approved' &&
                            m.fleetApplication?.additionalRequestStatus === 'pending')) && (
                          <>
                            <button className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => approveMerchantFleet(m._id)}>Approve bikes</button>
                            <button className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => rejectMerchantFleet(m._id)}>Reject bikes</button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {merchants.length === 0 && <p style={{ color: 'var(--gray-500)' }}>No merchants yet</p>}
                </>
                )}

                {merchantDetail && (
                  <div className="card" style={{ marginTop: 16, border: '2px solid var(--primary)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <h3 style={{ fontSize: 16 }}>{merchantDetail.merchant?.name}</h3>
                      <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => setMerchantDetail(null)}>← Back</button>
                    </div>
                    <p style={{ fontSize: 13 }}>NIN: {merchantDetail.merchant?.nin} · Guarantor: {merchantDetail.merchant?.guarantor?.name}</p>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '8px 0' }}>
                      {merchantDetail.merchant?.ninPhotoUrl && (
                        <a href={merchantDetail.merchant.ninPhotoUrl} target="_blank" rel="noreferrer">
                          <img src={merchantDetail.merchant.ninPhotoUrl} alt="NIN" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8 }} />
                          <div style={{ fontSize: 11 }}>NIN photo</div>
                        </a>
                      )}
                      {merchantDetail.merchant?.applicationSelfieUrl && (
                        <a href={merchantDetail.merchant.applicationSelfieUrl} target="_blank" rel="noreferrer">
                          <img src={merchantDetail.merchant.applicationSelfieUrl} alt="Selfie" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 8 }} />
                          <div style={{ fontSize: 11 }}>Applicant selfie</div>
                        </a>
                      )}
                    </div>
                    <h4 style={{ fontSize: 14 }}>Applied bikes</h4>
                    {(merchantDetail.merchant?.fleetApplication?.bikes || merchantDetail.merchant?.bikeDetails || []).map((b, i) => (
                      <div key={i} style={{ fontSize: 13, marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid var(--gray-100)' }}>
                        <strong>{b.label || b.plateNumber || `Bike ${i + 1}`}</strong> · {b.plateNumber} · {b.model || ''} · {b.color || ''}
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                          {(b.photoUrls || (b.photoUrl ? [b.photoUrl] : [])).map((u) => (
                            <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 6 }} /></a>
                          ))}
                        </div>
                        {b.videoUrl && (
                          <video src={b.videoUrl} controls style={{ width: '100%', maxHeight: 180, marginTop: 8, borderRadius: 8 }} />
                        )}
                        <div style={{ marginTop: 8 }}>
                          <strong style={{ fontSize: 12 }}>Documents / PDF</strong>
                          {(b.documentUrls || (b.papersUrl ? [b.papersUrl] : [])).length === 0 && (
                            <div style={{ color: 'var(--gray-500)', fontSize: 12 }}>No documents</div>
                          )}
                          {(b.documentUrls || (b.papersUrl ? [b.papersUrl] : [])).map((u, di) => (
                            <div key={u} style={{ display: 'flex', gap: 10, marginTop: 4, alignItems: 'center' }}>
                              <a href={u} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 11 }}>Open file {di + 1}</a>
                              {isAdmin && (
                                <a href={u} download target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 600 }}>Download</a>
                              )}
                              {isAdmin && (
                                <button type="button" className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: 11 }} onClick={async () => {
                                  try {
                                    await api.delete('/api/admin/media', { data: { riderId: merchantDetail.merchant._id, field: 'bikeDocument', bikeIndex: i, url: u } });
                                    setMessage('Document removed');
                                    openMerchant(merchantDetail.merchant._id);
                                  } catch (e) {
                                    setMessage(e.response?.data?.message || 'Delete failed');
                                  }
                                }}>Delete</button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                    <h4 style={{ fontSize: 14 }}>Live bikes / riders</h4>
                    <p style={{ fontSize: 13 }}>
                      {(merchantDetail.bikes || []).length} active bike(s) · {(merchantDetail.riders || []).length} rider(s)
                      {(merchantDetail.merchant?.pendingFleetExpansion ||
                        merchantDetail.merchant?.fleetApplication?.additionalRequestStatus === 'pending') && (
                        <span style={{ color: '#b45309', fontWeight: 600 }}> · fleet expansion pending</span>
                      )}
                    </p>
                    {(merchantDetail.merchant?.pendingFleetExpansion ||
                      (merchantDetail.merchant?.verificationStatus === 'approved' &&
                        merchantDetail.merchant?.fleetApplication?.additionalRequestStatus === 'pending')) && (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '8px 12px', fontSize: 12 }}
                          onClick={() => approveMerchantFleet(merchantDetail.merchant._id)}
                        >
                          Approve submitted bikes
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '8px 12px', fontSize: 12 }}
                          onClick={() => rejectMerchantFleet(merchantDetail.merchant._id)}
                        >
                          Reject submitted bikes
                        </button>
                      </div>
                    )}
                    <div style={{ marginTop: 12, padding: 10, background: 'var(--gray-50)', borderRadius: 8 }}>
                      <strong style={{ fontSize: 13 }}>Commission override %</strong>
                      <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                        <input type="number" min={0} max={100} defaultValue={merchantDetail.merchant?.commissionOverride ?? ''} id="merchant-c-override" style={{ width: 80, padding: 6 }} />
                        <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => {
                          const el = document.getElementById('merchant-c-override');
                          saveCommissionOverride(merchantDetail.merchant._id, el?.value);
                        }}>Save</button>
                        <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => saveCommissionOverride(merchantDetail.merchant._id, null)}>Clear</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

{tab === 'kyc' && <KycReview />}
            {tab === 'security' && <SecurityDesk />}
            {tab === 'managers' && (isAdmin || can('managersTab')) && <ManagersDesk />}

            {tab === 'customers' && (
              <div>
                {customerDetail ? (
                  <div className="card" style={{ border: '2px solid var(--primary)', padding: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                      <h3 style={{ fontSize: 16, margin: 0 }}>Customer · {customerDetail.name}</h3>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => freezeCustomer(customerDetail._id, !customerDetail.isFrozen)}>
                          {customerDetail.isFrozen ? 'Unfreeze' : 'Freeze'}
                        </button>
                        <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => setCustomerDetail(null)}>← Back</button>
                      </div>
                    </div>
                    <div style={{ fontSize: 13, lineHeight: 1.7 }}>
                      <div><strong>Email:</strong> {customerDetail.email || '—'}</div>
                      <div><strong>Phone:</strong> {customerDetail.phone || '—'}</div>
                      <div><strong>KYC:</strong> {customerDetail.kycStatus || '—'}</div>
                      <div><strong>Frozen:</strong> {customerDetail.isFrozen ? 'Yes' : 'No'}</div>
                      <div><strong>Wallet credit:</strong> ₦{Number(customerDetail.walletCreditBalance || 0).toLocaleString()}</div>
                      <div><strong>Joined:</strong> {customerDetail.createdAt ? new Date(customerDetail.createdAt).toLocaleString() : '—'}</div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ marginBottom: 12 }}>
                      <input
                        type="search"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder="Search customer name or email…"
                        style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--gray-200)', width: '100%', maxWidth: 360 }}
                      />
                    </div>
                    {customers
                      .filter((c) => {
                        const q = customerSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          String(c.name || '').toLowerCase().includes(q) ||
                          String(c.email || '').toLowerCase().includes(q) ||
                          String(c.phone || '').toLowerCase().includes(q)
                        );
                      })
                      .map((c) => (
                        <div
                          key={c._id}
                          className="card"
                          role="button"
                          tabIndex={0}
                          onClick={() => setCustomerDetail(c)}
                          onKeyDown={(e) => { if (e.key === 'Enter') setCustomerDetail(c); }}
                          style={{ padding: 12, marginBottom: 8, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
                        >
                          <div>
                            <strong>{c.name}</strong>
                            {c.isFrozen && <span className="badge badge-danger" style={{ marginLeft: 8 }}>Frozen</span>}
                            <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{c.email} · {c.phone}</div>
                          </div>
                          <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>Open details →</span>
                        </div>
                      ))}
                  </>
                )}
              </div>
            )}

            {tab === 'jobs' && (
              <div>
                {timelineJob ? (
                  <div className="card" style={{ padding: 16, border: '2px solid var(--primary)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                      <h3 style={{ fontSize: 16, margin: 0 }}>Job {timelineJob.jobId}</h3>
                      <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => setTimelineJob(null)}>
                        ← Back
                      </button>
                    </div>
                    <div style={{ fontSize: 13, marginBottom: 8 }}>
                      Status: <strong>{String(timelineJob.status).replace(/_/g, ' ')}</strong>
                      {' · '}₦{(timelineJob.agreedPrice || timelineJob.suggestedPrice || 0).toLocaleString()}
                      {' · '}{timelineJob.paymentMethod === 'bank_transfer' ? 'Bank' : 'COD'}
                      {timelineJob.bundleId ? ' · Grouped leg' : ' · Solo'}
                    </div>
                    <div style={{ fontSize: 13 }}>Customer: {timelineJob.customer?.name || '—'} · Rider: {timelineJob.rider?.name || '—'}</div>
                    <div style={{ fontSize: 13 }}>Pickup: {timelineJob.pickup?.description}</div>
                    <div style={{ fontSize: 13, marginBottom: 8 }}>Drop-off: {timelineJob.dropoff?.description}</div>
                    {timelineJob.isMultiStop && Array.isArray(timelineJob.stops) && timelineJob.stops.length > 0 && (
                      <div style={{ marginBottom: 12 }}>
                        <strong style={{ fontSize: 13 }}>Stops</strong>
                        <ol style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12 }}>
                          {timelineJob.stops
                            .slice()
                            .sort((a, b) => (a.sequence || 0) - (b.sequence || 0))
                            .map((st, idx) => (
                              <li key={st._id || idx} style={{ marginBottom: 4 }}>
                                {st.type || 'stop'} · {st.address || st.description || '—'}
                                {st.status ? ` · ${st.status}` : ''}
                              </li>
                            ))}
                        </ol>
                      </div>
                    )}
                    {(timelineJob.statusHistory || []).slice().sort((a, b) => new Date(a.timestamp || 0) - new Date(b.timestamp || 0)).map((h, i) => (
                      <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid var(--gray-200)', fontSize: 13 }}>
                        <strong>{String(h.status || '').replace(/_/g, ' ')}</strong>
                        <div style={{ color: 'var(--gray-500)' }}>{h.timestamp ? new Date(h.timestamp).toLocaleString() : ''}{h.updatedBy?.name ? ` · ${h.updatedBy.name}` : ''}</div>
                        {h.note && (
                          <div style={String(h.note).includes('out of suggested order') ? { color: '#b45309' } : undefined}>
                            {h.note}
                          </div>
                        )}
                        {h.photo && <a href={h.photo} target="_blank" rel="noreferrer">Media</a>}
                      </div>
                    ))}
                    <JobMediaGallery job={timelineJob} title="All job media" />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }} onClick={(e) => e.stopPropagation()}>
                      {!['completed','cancelled'].includes(timelineJob.status) && (
                        <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => cancelJobAdmin(timelineJob._id)}>Cancel job</button>
                      )}
                    </div>
                  </div>
                ) : (
                <>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center' }}>
                  {[
                    { id: 'all', label: 'All jobs' },
                    { id: 'solo', label: 'Solo jobs' },
                    { id: 'grouped', label: 'Grouped trips' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={jobsListMode === opt.id ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      onClick={() => setJobsListMode(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                  <input
                    type="search"
                    value={jobsSearch}
                    onChange={(e) => setJobsSearch(e.target.value)}
                    placeholder="Search job code, customer, rider, address…"
                    style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--gray-200)', minWidth: 200, flex: '1 1 220px' }}
                  />
                </div>

                {(() => {
                  const q = jobsSearch.trim().toLowerCase();
                  const matchJob = (j) => {
                    if (!q) return true;
                    const hay = [
                      j.jobId,
                      j.status,
                      j.customer?.name,
                      j.rider?.name,
                      j.pickup?.description,
                      j.dropoff?.description,
                      j.paymentMethod,
                      String(j.bundleId || ''),
                    ]
                      .filter(Boolean)
                      .join(' ')
                      .toLowerCase();
                    return hay.includes(q);
                  };
                  const soloJobs = jobs.filter((j) => !j.bundleId).filter(matchJob);
                  const groupedMap = new Map();
                  jobs.filter((j) => j.bundleId).forEach((j) => {
                    const k = String(j.bundleId);
                    if (!groupedMap.has(k)) groupedMap.set(k, []);
                    groupedMap.get(k).push(j);
                  });
                  let groupedList = [...groupedMap.entries()].map(([bid, legs]) => ({
                    bundleId: bid,
                    legs,
                    head: legs[0],
                    tripTotal: legs.reduce(
                      (sum, x) =>
                        sum + (Number(x.finalGroupedPrice) || Number(x.agreedPrice) || Number(x.suggestedPrice) || 0),
                      0
                    ),
                  }));
                  if (q) {
                    groupedList = groupedList.filter(
                      (g) => g.legs.some(matchJob) || String(g.bundleId).toLowerCase().includes(q)
                    );
                  }
                  const showSolo = jobsListMode === 'all' || jobsListMode === 'solo';
                  const showGrouped = jobsListMode === 'all' || jobsListMode === 'grouped';
                  return (
                    <>
                      {showGrouped && groupedList.length > 0 && (
                        <div style={{ marginBottom: 16 }}>
                          <h3 style={{ fontSize: 15, margin: '0 0 10px' }}>
                            Grouped deliveries ({groupedList.length})
                          </h3>
                          {groupedList.slice(0, 80).map((g) => (
                            <div
                              key={g.bundleId}
                              className="card"
                              role="button"
                              tabIndex={0}
                              onClick={() => openJobTimeline(g.head._id)}
                              onKeyDown={(e) => e.key === 'Enter' && openJobTimeline(g.head._id)}
                              style={{ padding: 12, marginBottom: 8, borderLeft: '4px solid var(--primary)', cursor: 'pointer' }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <strong>Grouped · {g.legs.length} leg(s)</strong>
                                  <span className="badge badge-info" style={{ marginLeft: 8 }}>{g.head?.status}</span>
                                  <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                                    Rider: {g.head?.rider?.name || '—'} · Total ₦{g.tripTotal.toLocaleString()}
                                  </div>
                                  <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12 }}>
                                    {g.legs.map((leg) => (
                                      <li key={leg._id} style={{ marginBottom: 4 }}>
                                        <strong>{leg.jobId}</strong> · {leg.customer?.name || 'Customer'} ·{' '}
                                        {(leg.pickup?.description || '').slice(0, 40)} → {(leg.dropoff?.description || '').slice(0, 40)} · ₦
                                        {(Number(leg.finalGroupedPrice) || Number(leg.agreedPrice) || Number(leg.suggestedPrice) || 0).toLocaleString()}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                                  <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => openJobTimeline(g.head._id)}>Details</button>
                                  {!['completed','cancelled'].includes(g.head?.status) && (
                                    <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => cancelJobAdmin(g.head._id)}>Cancel leg</button>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {showSolo && (
                        <div>
                          {jobsListMode !== 'solo' && <h3 style={{ fontSize: 15, margin: '0 0 10px' }}>Solo jobs</h3>}
                          {soloJobs.slice(0, 80).map((j) => (
                  <div
                    key={j._id}
                    className="card"
                    role="button"
                    tabIndex={0}
                    onClick={() => openJobTimeline(j._id)}
                    onKeyDown={(e) => e.key === 'Enter' && openJobTimeline(j._id)}
                    style={{ padding: 12, marginBottom: 8, cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>{j.jobId}</strong><span className="badge badge-info">{j.status}</span></div>
                    <div style={{ fontSize: 13, color: 'var(--gray-500)' }}>{j.customer?.name} → {j.rider?.name || '—'}</div>
                    <div style={{ fontSize: 12 }}>₦{(j.amountDue != null ? j.amountDue : (j.agreedPrice || j.suggestedPrice || 0)).toLocaleString()}{j.merchantSelfBooking ? ' (platform fee)' : ''} · {j.paymentMethod || '—'}</div>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                      {(j.pickup?.description || '').slice(0, 48)} → {(j.dropoff?.description || '').slice(0, 48)}
                    </div>
                    <div style={{ marginTop: 8 }} onClick={(e) => e.stopPropagation()}>
                      <button className="btn btn-primary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => openJobTimeline(j._id)}>View details</button>
                    </div>
                  </div>
                          ))}
                          {soloJobs.length === 0 && jobsListMode !== 'grouped' && (
                            <p style={{ color: 'var(--gray-500)', fontSize: 13 }}>No solo jobs match.</p>
                          )}
                        </div>
                      )}
                      {jobsListMode === 'grouped' && groupedList.length === 0 && (
                        <p style={{ color: 'var(--gray-500)', fontSize: 13 }}>No grouped trips match.</p>
                      )}
                    </>
                  );
                })()}
                </>
                )}
              </div>
            )}

            
{tab === 'disputes' && (
              <div>
                {disputes.length === 0 ? <p style={{ color: 'var(--gray-500)' }}>No disputes</p> : disputes.map((j) => (
                  <div key={j._id} className="card" style={{ marginBottom: 12 }}>
                    <strong>{j.jobId}</strong> <span className="badge badge-danger">{j.status}</span>
                    <p style={{ fontSize: 13, color: 'var(--gray-500)' }}>{j.customer?.name} → {j.rider?.name || '—'}</p>
                    {j.freezeReason && <p style={{ fontSize: 12, color: 'var(--danger)' }}>{j.freezeReason}</p>}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                      <button className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => disputeAction(j._id, 'resolve_pay_rider')}>Pay rider + complete</button>
                      <button className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => disputeAction(j._id, 'resolve_refund_customer')}>Customer side</button>
                      <button className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => disputeAction(j._id, 'resolve_partial')}>Partial pay</button>
                      <button className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => disputeAction(j._id, 'resolve_requeue')}>Requeue offers</button>
                      <button className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => openJobTimeline(j._id)}>Details</button>
                    </div>
                  </div>
                ))}
              </div>
            )}


            {tab === 'payment' && (
              <div>
                <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
                  {[
                    ['transfers', `Transfers (${pendingTransfers.length})`],
                    ['clearances', `Clearances (${pendingClearances.length})`],
                    ['withdraws', `Withdraws (${pendingWithdraws.length})`],
                    ['bank', `Bank KYC (${bankKycList.length})`],
                    ['settlements', 'Settlements'],
                    ['commPay', `Comm. pay (${commissionPayments.filter((x) => x.status === 'pending_review').length})`],
                    ['guestHolds', `Guest holds (${(guestHolds || []).length})`],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={paymentSubTab === key ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ padding: '8px 12px', fontSize: 12 }}
                      onClick={() => setPaymentSubTab(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {paymentSubTab === 'guestHolds' && (
                  <div>
                    <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 12 }}>
                      Guest bookings completed by someone who then logged in as a <strong>rider</strong> or <strong>merchant</strong>.
                      The job was <strong>not</strong> created on their account. Review payment references and create/link a customer booking manually if they paid.
                    </p>
                    {(guestHolds || []).length === 0 ? (
                      <p style={{ color: 'var(--gray-500)' }}>No open guest booking holds</p>
                    ) : (
                      (guestHolds || []).map((h) => (
                        <div key={h._id} className="card" style={{ marginBottom: 12, padding: 14 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                            <div>
                              <strong>{h.attemptedName || h.attemptedBy?.name || 'User'}</strong>
                              <span className="badge" style={{ marginLeft: 8 }}>{h.attemptedRole || h.attemptedBy?.role}</span>
                              <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 4 }}>
                                {h.attemptedEmail || h.attemptedBy?.email} · {h.attemptedPhone || h.attemptedBy?.phone}
                              </div>
                              <div style={{ fontSize: 14, marginTop: 6 }}>
                                <strong>₦{(h.suggestedPrice || 0).toLocaleString()}</strong>
                                {' · '}
                                {h.paymentMethod === 'cash' ? 'COD' : 'Bank'}
                                {h.paymentReference ? ` · Ref: ${h.paymentReference}` : ' · No payment ref'}
                              </div>
                              <div style={{ fontSize: 13, marginTop: 6 }}>
                                <div><strong>Pickup:</strong> {h.pickupDescription || '—'}</div>
                                <div><strong>Drop-off:</strong> {h.dropoffDescription || '—'}</div>
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 4 }}>
                                {h.createdAt ? new Date(h.createdAt).toLocaleString() : ''}
                              </div>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: '8px 12px', fontSize: 12 }}
                                onClick={async () => {
                                  try {
                                    await api.put(`/api/admin/guest-booking-holds/${h._id}`, { action: 'resolve', note: 'Handled' });
                                    setGuestHolds((list) => list.filter((x) => x._id !== h._id));
                                    setMessage('Guest hold marked resolved');
                                  } catch (e) {
                                    setMessage(e.response?.data?.message || 'Failed');
                                  }
                                }}
                              >
                                Mark resolved
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '8px 12px', fontSize: 12 }}
                                onClick={async () => {
                                  try {
                                    await api.put(`/api/admin/guest-booking-holds/${h._id}`, { action: 'dismiss' });
                                    setGuestHolds((list) => list.filter((x) => x._id !== h._id));
                                  } catch (e) {
                                    setMessage(e.response?.data?.message || 'Failed');
                                  }
                                }}
                              >
                                Dismiss
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {paymentSubTab === 'transfers' && (
                  <div>
                    <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 12 }}>
                      Bank-transfer bookings wait here until you approve. Riders are notified only after approval.
                    </p>
                    {pendingTransfers.length === 0 ? (
                      <p style={{ color: 'var(--gray-500)' }}>No pending bank transfers</p>
                    ) : (
                      pendingTransfers.map((j) => (
                        <div key={j._id} className="card" style={{ marginBottom: 12, padding: 14 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                            <div>
                              <strong>{j.jobId}</strong>
                              <span className="badge badge-warning" style={{ marginLeft: 8 }}>pending payment</span>
                              <div style={{ fontSize: 13, marginTop: 6 }}>
                                <strong>
                                  ₦{(
                                    j.amountDue != null
                                      ? j.amountDue
                                      : (j.agreedPrice || j.suggestedPrice || 0)
                                  ).toLocaleString()}
                                </strong>
                                {j.merchantSelfBooking ? (
                                  <span style={{ fontSize: 12, color: 'var(--gray-500)' }}> platform fee</span>
                                ) : null}
                                {' · '}
                                {j.customer?.name || 'Customer'} ({j.customer?.phone || '—'})
                              </div>
                              {j.paymentReference && (
                                <div style={{ fontSize: 12, marginTop: 4, color: 'var(--primary-dark)' }}>Ref: {j.paymentReference}</div>
                              )}
                              <div style={{ fontSize: 13, marginTop: 8 }}>
                                <div><strong>Pickup:</strong> {j.pickup?.description || '—'}</div>
                                <div><strong>Drop-off:</strong> {j.dropoff?.description || '—'}</div>
                                {j.isMultiStop && Array.isArray(j.stops) && j.stops.length > 0 && (
                                  <div style={{ marginTop: 6, fontSize: 12, color: 'var(--gray-700)' }}>
                                    <strong>All stops:</strong>
                                    <ol style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                                      {j.stops
                                        .slice()
                                        .sort((a, b) => (a.sequence || 0) - (b.sequence || 0))
                                        .map((st, i) => (
                                          <li key={i}>
                                            {(st.type || 'stop')}
                                            {st.sequence != null ? ` #${st.sequence}` : ''}: {st.description || '—'}
                                          </li>
                                        ))}
                                    </ol>
                                  </div>
                                )}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--gray-400)', marginTop: 4 }}>
                                {j.createdAt ? new Date(j.createdAt).toLocaleString() : ''}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                              <button className="btn btn-primary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => approvePayment(j._id)}>Approve</button>
                              <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => rejectPayment(j._id)}>Reject</button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {paymentSubTab === 'clearances' && (
                  <div>
                    <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 12 }}>
                      Delivered jobs awaiting completion clearance. Approve moves rider earning to available balance.
                    </p>
                    {pendingClearances.length === 0 ? (
                      <p style={{ color: 'var(--gray-500)' }}>No pending clearances</p>
                    ) : (
                      (clearanceCards.length ? clearanceCards : pendingClearances).map((j) => (
                        <div key={j.bundleId || j._id} className="card" style={{ marginBottom: 12, padding: 14 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                            <div>
                              {j.isGroupedClearance ? (
                                <>
                                  <strong>Grouped trip {j.tripId || ''}</strong>
                                  <span className="badge badge-info" style={{ marginLeft: 8 }}>
                                    {j.legCount} jobs · pending clearance
                                  </span>
                                  <div style={{ fontSize: 13, marginTop: 6 }}>
                                    Rider: {j.rider?.name || '—'} · Customers:{' '}
                                    {(j.customerNames || []).join(', ') || '—'}
                                  </div>
                                  <div style={{ fontSize: 13 }}>
                                    Trip total ₦{(j.tripTotalCollected || 0).toLocaleString()} · Rider trip earning ₦
                                    {(j.tripRiderEarning || 0).toLocaleString()}
                                    {Number(j.tripCashToCollect) > 0
                                      ? ` · COD cash with rider ₦${Number(j.tripCashToCollect).toLocaleString()}`
                                      : ''}
                                    {' · '}
                                    {j.paymentMethod === 'bank_transfer' ? 'Bank' : 'COD / mixed'}
                                  </div>
                                  <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>
                                    Clear to available ₦
                                    {(
                                      j.tripPendingHold != null
                                        ? Number(j.tripPendingHold)
                                        : Math.max(
                                            0,
                                            (Number(j.tripRiderEarning) || 0) -
                                              Math.min(
                                                Number(j.tripCashToCollect) || 0,
                                                Number(j.tripRiderEarning) || 0
                                              )
                                          )
                                    ).toLocaleString()}
                                    {Number(j.tripCashToCollect) > 0
                                      ? ' (earning − COD cash already collected)'
                                      : ''}
                                  </div>
                                  <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 4 }}>
                                    Legs: {(j.jobIds || []).join(', ')}
                                  </div>
                                  <p style={{ fontSize: 11, color: 'var(--gray-500)', margin: '6px 0 0' }}>
                                    One approve releases the full trip earning once for all legs.
                                  </p>
                                </>
                              ) : (
                                <>
                                  <strong>{j.jobId}</strong>
                                  <span className="badge badge-warning" style={{ marginLeft: 8 }}>pending clearance</span>
                                  <div style={{ fontSize: 13, marginTop: 6 }}>
                                    Rider: {j.rider?.name || '—'} · Customer: {j.customer?.name || '—'}
                                  </div>
                                  <div style={{ fontSize: 13 }}>
                                    {j.merchantSelfBooking
                                      ? `Own-goods · Platform fee ₦${(j.commissionAmount || j.platformTake || 0).toLocaleString()} · Rider earning ₦0`
                                      : `Earning ₦${(j.riderEarning || 0).toLocaleString()} · Commission ₦${(j.commissionAmount || 0).toLocaleString()}`}
                                    {' · '}{j.paymentMethod === 'bank_transfer' ? 'Bank' : 'COD'}
                                  </div>
                                  {j.proofPhotos?.delivered && (
                                    <a href={j.proofPhotos.delivered} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>View delivery proof</a>
                                  )}
                                </>
                              )}
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                              <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => openJobTimeline(j._id)}>Timeline</button>
                              {!j.isGroupedClearance && !['completed','cancelled'].includes(j.status) && (
                                <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => cancelJobAdmin(j._id)}>Cancel job</button>
                              )}
                              <button className="btn btn-primary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => approveClearance(j._id)}>
                                {j.isGroupedClearance ? 'Approve trip clearance' : 'Approve clearance'}
                              </button>
                              {!j.isGroupedClearance && (
                                <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => rejectClearance(j._id)}>Reject</button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {paymentSubTab === 'withdraws' && (
                  <div>
                    {pendingWithdraws.length === 0 ? (
                      <p style={{ color: 'var(--gray-500)' }}>No pending withdraws</p>
                    ) : (
                      pendingWithdraws.map((w) => (
                        <div key={w._id} className="card" style={{ marginBottom: 12, padding: 14 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                            <div>
                              <strong>{w.rider?.name || 'Rider'}</strong>
                              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--primary)' }}>₦{(w.amount || 0).toLocaleString()}</div>
                              <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                                {w.bankSnapshot?.bankName} · {w.bankSnapshot?.accountName} · {w.bankSnapshot?.accountNumber}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--gray-400)' }}>
                                {w.createdAt ? new Date(w.createdAt).toLocaleString() : ''}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button className="btn btn-primary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => markWithdrawPaid(w._id)}>Mark paid</button>
                              <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => rejectWithdraw(w._id)}>Reject</button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {paymentSubTab === 'bank' && (
                  <div>
                    {bankKycList.length === 0 ? (
                      <p style={{ color: 'var(--gray-500)' }}>No bank KYC submissions</p>
                    ) : (
                      bankKycList.map((r) => (
                        <div key={r._id} className="card" style={{ marginBottom: 12, padding: 14 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                            <div>
                              <strong>{r.name}</strong>
                              <div style={{ fontSize: 13 }}>{r.phone} · {r.email}</div>
                              <div style={{ fontSize: 13, marginTop: 4 }}>
                                {r.riderBank?.bankName} · {r.riderBank?.accountName} · {r.riderBank?.accountNumber}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8 }}>
                              <button className="btn btn-primary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => reviewBankKyc(r._id, 'approve')}>Approve</button>
                              <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => reviewBankKyc(r._id, 'reject')}>Reject</button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {paymentSubTab === 'commPay' && (
                  <div>
                    <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 12 }}>
                      Rider COD commission bank transfers. Approve confirms receipt; use Settlements to clear owed and mark paid.
                    </p>
                    {commissionPayments.length === 0 ? (
                      <p style={{ color: 'var(--gray-500)' }}>No commission payments</p>
                    ) : (
                      commissionPayments.map((c) => (
                        <div key={c._id} className="card" style={{ marginBottom: 12, padding: 14 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                            <div>
                              <strong>₦{(c.amount || 0).toLocaleString()}</strong>
                              <span className="badge badge-warning" style={{ marginLeft: 8 }}>{c.status}</span>
                              <div style={{ fontSize: 13, marginTop: 6 }}>
                                {c.rider?.name || 'Rider'} · {c.rider?.phone || '—'}
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                                Account owed: ₦{(c.rider?.commissionOwed || 0).toLocaleString()}
                                {c.paymentReference ? ` · Ref: ${c.paymentReference}` : ''}
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--gray-400)' }}>
                                {c.createdAt ? new Date(c.createdAt).toLocaleString() : ''}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              {c.status === 'pending_review' && (
                                <>
                                  <button type="button" className="btn btn-primary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => reviewCommissionPay(c._id, 'approve')}>Approve</button>
                                  <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => reviewCommissionPay(c._id, 'reject')}>Reject</button>
                                </>
                              )}
                              {c.status === 'approved' && (
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  style={{ padding: '6px 10px', fontSize: 12 }}
                                  onClick={() => settleCommissionPayment(c._id)}
                                >
                                  Settle now
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {paymentSubTab === 'settlements' && (
                  <div>
                    <h3 style={{ fontSize: 15, margin: '0 0 10px' }}>Ready to settle</h3>
                    <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 12 }}>
                      Approved commission payments from riders. Settle to clear owed balance and mark paid.
                    </p>
                    {(commissionPayments || []).filter((c) => c.status === 'approved').length === 0 ? (
                      <p style={{ color: 'var(--gray-500)', marginBottom: 20 }}>No approved commission payments waiting to settle</p>
                    ) : (
                      (commissionPayments || [])
                        .filter((c) => c.status === 'approved')
                        .map((c) => (
                          <div key={c._id} className="card" style={{ marginBottom: 12, padding: 14 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                              <div>
                                <strong>{c.rider?.name || 'Rider'}</strong>
                                <span className="badge badge-info" style={{ marginLeft: 8 }}>approved</span>
                                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--primary)', marginTop: 4 }}>
                                  ₦{(c.amount || 0).toLocaleString()}
                                </div>
                                <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                                  Account owed: ₦{(c.rider?.commissionOwed || 0).toLocaleString()}
                                  {c.paymentReference ? ` · Ref: ${c.paymentReference}` : ''}
                                </div>
                              </div>
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: '8px 14px', fontSize: 13 }}
                                onClick={() => settleCommissionPayment(c._id)}
                              >
                                Settle
                              </button>
                            </div>
                          </div>
                        ))
                    )}

                    <h3 style={{ fontSize: 15, margin: '20px 0 10px' }}>Settlement history</h3>
                    {commissionSettlements.length === 0 ? (
                      <p style={{ color: 'var(--gray-500)' }}>No settlements yet</p>
                    ) : (
                      commissionSettlements.map((s) => (
                        <div key={s._id} className="card" style={{ marginBottom: 8, padding: 12, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                          <div>
                            <strong>{s.rider?.name || 'Rider'}</strong>
                            <div style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 700 }}>₦{(s.amount || 0).toLocaleString()}</div>
                            <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{s.note || '—'}{s.job?.jobId ? ` · Job ${s.job.jobId}` : ''}</div>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--gray-500)', textAlign: 'right' }}>
                            {s.createdAt ? new Date(s.createdAt).toLocaleString() : ''}
                            <div>by {s.settledBy?.name || 'admin'}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* NOW-5 timeline modal-ish panel */}
                {timelineJob && (
                  <div className="card" style={{ marginTop: 20, border: '2px solid var(--primary)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <h3 style={{ fontSize: 16, margin: 0 }}>Timeline · {timelineJob.jobId}</h3>
                      <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px', fontSize: 12 }} onClick={() => setTimelineJob(null)}>Close</button>
                    </div>
                    <div style={{ fontSize: 13, marginBottom: 8 }}>
                      Status: <strong>{String(timelineJob.status).replace(/_/g, ' ')}</strong>
                      {' · '}{timelineJob.paymentMethod === 'bank_transfer' ? 'Bank transfer' : 'COD'}
                    </div>
                    {(timelineJob.statusHistory || []).slice().sort((a, b) => new Date(a.timestamp || 0) - new Date(b.timestamp || 0)).map((h, i) => (
                      <div key={i} style={{ padding: '10px 0', borderBottom: '1px solid var(--gray-200)', fontSize: 13 }}>
                        <div style={{ fontWeight: 600 }}>{String(h.status || '').replace(/_/g, ' ')}</div>
                        <div style={{ color: 'var(--gray-500)' }}>
                          {h.timestamp ? new Date(h.timestamp).toLocaleString() : ''}
                          {h.updatedBy?.name ? ` · ${h.updatedBy.name}` : ''}
                          {h.updatedBy?.role ? ` (${h.updatedBy.role})` : ''}
                        </div>
                        {h.note && (
                          <div
                            style={{
                              marginTop: 4,
                              color: String(h.note).includes('out of suggested order') ? '#b45309' : undefined,
                            }}
                          >
                            {h.note}
                          </div>
                        )}
                        {h.photo && (
                          <a href={h.photo} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>View media</a>
                        )}
                      </div>
                    ))}
                    <JobMediaGallery job={timelineJob} title="All job media" />
                  </div>
                )}
              </div>
            )}

{tab === 'finance' && (
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16, alignItems: 'center' }}>
                  <select
                    value={financePeriod || 'custom'}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === 'custom') {
                        setFinancePeriod('custom');
                      } else {
                        setFinancePeriod(v);
                        setCustomFrom('');
                        setCustomTo('');
                      }
                    }}
                  >
                    <option value="today">Today</option>
                    <option value="week">This week</option>
                    <option value="month">This month</option>
                    <option value="year">This year</option>
                    <option value="custom">Custom date…</option>
                  </select>
                  {financePeriod === 'custom' && (
                    <select value={financeDays} onChange={(e) => setFinanceDays(Number(e.target.value))}>
                      <option value={7}>Last 7 days</option>
                      <option value={14}>Last 14 days</option>
                      <option value={30}>Last 30 days</option>
                      <option value={90}>Last 90 days</option>
                    </select>
                  )}

                  {(financePeriod === 'custom' || !financePeriod) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, width: '100%', alignItems: 'center' }}>
                      <label style={{ fontSize: 12, color: 'var(--gray-500)' }}>Year</label>
                      <input type="number" min={2020} max={2100} value={customYear} onChange={(e) => setCustomYear(e.target.value)} style={{ width: 90, padding: '6px 8px', fontSize: 13 }} placeholder="Year" />
                      <label style={{ fontSize: 12, color: 'var(--gray-500)' }}>Month</label>
                      <input type="number" min={1} max={12} value={customMonth} onChange={(e) => setCustomMonth(e.target.value)} style={{ width: 70, padding: '6px 8px', fontSize: 13 }} placeholder="1-12" />
                      <label style={{ fontSize: 12, color: 'var(--gray-500)' }}>Day</label>
                      <input type="number" min={1} max={31} value={customDay} onChange={(e) => setCustomDay(e.target.value)} style={{ width: 70, padding: '6px 8px', fontSize: 13 }} placeholder="1-31" />
                      <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>or range:</span>
                      <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} style={{ padding: '6px 8px', fontSize: 13 }} />
                      <span style={{ fontSize: 12 }}>→</span>
                      <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} style={{ padding: '6px 8px', fontSize: 13 }} />
                    </div>
                  )}

                  <button type="button" className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 13 }} onClick={() => loadFinance(financeDays, financePeriod)}>Refresh</button>
                  {user?.role === 'admin' && (
                    <button type="button" className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 13 }} disabled={exportBusy} onClick={exportPdf}>Export PDF</button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, marginBottom: 16 }}>
                  <div className="card" style={{ textAlign: 'center', padding: 10 }}>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Merchant jobs</div>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>{finance.period?.merchantJobsTotal || 0}</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 10 }}>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Merchant successful</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#166534' }}>{finance.period?.merchantJobsSuccess || 0}</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 10 }}>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Merchant cancelled</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#991b1b' }}>{finance.period?.merchantJobsFail || 0}</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 10 }}>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Guest jobs</div>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>{finance.period?.guestJobsTotal || 0}</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 10 }}>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Guest successful</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#166534' }}>{finance.period?.guestJobsSuccess || 0}</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 10 }}>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Guest cancelled</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#991b1b' }}>{finance.period?.guestJobsFail || 0}</div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 16 }}>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)' }}>{finance.period?.groupedTripsCount || 0}</div>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Grouped trips</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>{finance.period?.groupedJobsCount || 0}</div>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Grouped job legs</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>₦{(finance.period?.groupedRevenue || 0).toLocaleString()}</div>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Grouped revenue</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)' }}>₦{(finance.period?.groupedPlatformTake || 0).toLocaleString()}</div>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Grouped platform take</div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 16 }}>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Commission owed (live)</div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--danger)' }}>₦{(finance.totals.owed || 0).toLocaleString()}</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Collected (lifetime)</div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--primary)' }}>₦{(finance.totals.collected || 0).toLocaleString()}</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Rider earnings (lifetime)</div>
                    <div style={{ fontSize: 20, fontWeight: 800 }}>₦{(finance.totals.earned || 0).toLocaleString()}</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Pending clearance</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#b45309' }}>₦{(finance.totals.pendingClearance || 0).toLocaleString()}</div>
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Available balances</div>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>₦{(finance.totals.availableBalance || 0).toLocaleString()}</div>
                  </div>
                </div>

                {finance.compare && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 16 }}>
                    <div className="card" style={{ padding: 12 }}>
                      <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Period revenue</div>
                      <div style={{ fontSize: 16, fontWeight: 800 }}>
                        ₦{(finance.compare.revenue?.current || 0).toLocaleString()}
                        <ChangeBadge pct={finance.compare.revenue?.changePct} />
                      </div>
                    </div>
                    <div className="card" style={{ padding: 12 }}>
                      <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Period commission</div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--primary)' }}>
                        ₦{Math.round(finance.compare.commission?.current || 0).toLocaleString()}
                        <ChangeBadge pct={finance.compare.commission?.changePct} />
                      </div>
                    </div>
                    <div className="card" style={{ padding: 12 }}>
                      <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Withdraws paid</div>
                      <div style={{ fontSize: 16, fontWeight: 800 }}>
                        ₦{(finance.compare.withdrawPaid?.current || 0).toLocaleString()}
                        <ChangeBadge pct={finance.compare.withdrawPaid?.changePct} />
                      </div>
                    </div>
                    <div className="card" style={{ padding: 12 }}>
                      <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Completed jobs</div>
                      <div style={{ fontSize: 16, fontWeight: 800 }}>
                        {finance.compare.jobs?.current || 0}
                        <ChangeBadge pct={finance.compare.jobs?.changePct} />
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 16 }}>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Merchant commissions ({finance.periodDays || financeDays}d)</div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#7c3aed' }}>
                      ₦{(finance.period?.merchantCommission || 0).toLocaleString()}
                    </div>
                    {finance.compare?.merchantCommission && (
                      <ChangeBadge pct={finance.compare.merchantCommission.changePct} />
                    )}
                  </div>
                  <div className="card" style={{ textAlign: 'center', padding: 12 }}>
                    <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>VAT collected ({finance.periodDays || financeDays}d)</div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#0369a1' }}>
                      ₦{(finance.period?.vat || 0).toLocaleString()}
                    </div>
                    {finance.compare?.vat && <ChangeBadge pct={finance.compare.vat.changePct} />}
                  </div>
                </div>

                {finance.series?.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 16, width: '100%' }}>
                    <div style={{ width: '100%', maxWidth: '100%' }}>
                      <BarChart
                        title={`Revenue per day (${finance.periodDays || financeDays}d)`}
                        data={finance.series.map((s) => ({ label: s.date.slice(5), value: s.revenue }))}
                        color="#2563eb"
                        height={140}
                      />
                    </div>
                    <div style={{ width: '100%', maxWidth: '100%' }}>
                      <BarChart
                        title="Rider commission per day"
                        data={finance.series.map((s) => ({ label: s.date.slice(5), value: s.commission }))}
                        color="#0d6b3a"
                        height={140}
                      />
                    </div>
                    <div style={{ width: '100%', maxWidth: '100%' }}>
                      <BarChart
                        title="Merchant commission per day"
                        data={finance.series.map((s) => ({
                          label: s.date.slice(5),
                          value: s.merchantCommission || 0,
                        }))}
                        color="#7c3aed"
                        height={140}
                      />
                    </div>
                    <div style={{ width: '100%', maxWidth: '100%' }}>
                      <BarChart
                        title="VAT collected per day"
                        data={finance.series.map((s) => ({ label: s.date.slice(5), value: s.vat || 0 }))}
                        color="#0369a1"
                        height={140}
                      />
                    </div>
                    <div style={{ width: '100%', maxWidth: '100%' }}>
                      <BarChart
                        title="Withdrawals paid per day (₦)"
                        data={finance.series.map((s) => ({ label: s.date.slice(5), value: s.withdrawAmount }))}
                        color="#b45309"
                        height={140}
                      />
                    </div>
                  </div>
                )}

                {user?.role === 'admin' && (
                  <div className="card" style={{ padding: 12, marginBottom: 16 }}>
                    <strong style={{ fontSize: 13 }}>VAT records (admin only)</strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8, alignItems: 'center' }}>
                      <button type="button" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px', borderColor: '#b91c1c', color: '#b91c1c' }} onClick={deleteVatAll}>
                        Clear all VAT
                      </button>
                      <input
                        value={deleteVatCode}
                        onChange={(e) => setDeleteVatCode(e.target.value)}
                        placeholder="Job ID to clear VAT"
                        style={{ padding: '6px 10px', fontSize: 13, minWidth: 160, flex: '1 1 140px' }}
                      />
                      <button type="button" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={deleteVatByCode}>
                        Clear VAT on job
                      </button>
                    </div>
                  </div>
                )}

                {(finance.vatRows || []).length > 0 && (
                  <div className="card" style={{ padding: 12, marginBottom: 16, overflowX: 'auto' }}>
                    <h3 style={{ fontSize: 15, marginBottom: 10 }}>VAT collections (period)</h3>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 480 }}>
                      <thead>
                        <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--gray-200)' }}>
                          <th style={{ padding: '8px 6px' }}>Booking ID</th>
                          <th style={{ padding: '8px 6px' }}>Role</th>
                          <th style={{ padding: '8px 6px' }}>Name</th>
                          <th style={{ padding: '8px 6px' }}>VAT</th>
                          <th style={{ padding: '8px 6px' }}>Date</th>
                          {user?.role === 'admin' ? <th style={{ padding: '8px 6px' }}>Action</th> : null}
                        </tr>
                      </thead>
                      <tbody>
                        {finance.vatRows.map((row) => (
                          <tr key={row.jobMongoId || row.jobId} style={{ borderBottom: '1px solid var(--gray-100)' }}>
                            <td style={{ padding: '8px 6px', fontWeight: 600 }}>{row.jobId}</td>
                            <td style={{ padding: '8px 6px', textTransform: 'capitalize' }}>{row.userRole}</td>
                            <td style={{ padding: '8px 6px' }}>{row.userName}</td>
                            <td style={{ padding: '8px 6px' }}>₦{(row.vatAmount || 0).toLocaleString()}</td>
                            <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>
                              {row.collectedAt ? new Date(row.collectedAt).toLocaleString() : '—'}
                            </td>
                            {user?.role === 'admin' ? (
                              <td style={{ padding: '8px 6px' }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ fontSize: 11, padding: '4px 8px' }}
                                  onClick={async () => {
                                    if (!window.confirm(`Clear VAT on ${row.jobId}?`)) return;
                                    try {
                                      await api.delete(`/api/admin/vat/by-job/${encodeURIComponent(row.jobId)}`);
                                      setMessage(`VAT cleared on ${row.jobId}`);
                                      loadFinance(financeDays, financePeriod);
                                    } catch (e) {
                                      setMessage(e.response?.data?.message || 'Failed');
                                    }
                                  }}
                                >
                                  Clear
                                </button>
                              </td>
                            ) : null}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <h3 style={{ fontSize: 16, marginBottom: 10 }}>Riders with commission owed</h3>
                {finance.riders.map((r) => (
                  <div key={r._id} className="card" style={{ padding: 12, marginBottom: 8, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <strong>{r.name}</strong>
                      <div style={{ color: 'var(--danger)', fontWeight: 700 }}>₦{(r.commissionOwed || 0).toLocaleString()} owed</div>
                      <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{r.phone || r.email || ''}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input type="number" placeholder="Amount" value={payAmount[r._id] || ''} onChange={(e) => setPayAmount({ ...payAmount, [r._id]: e.target.value })} style={{ width: 100, padding: 8, borderRadius: 8, border: '1px solid var(--gray-200)' }} />
                      <button className="btn btn-primary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => markCommission(r._id)}>Settle amount</button>
                      <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} onClick={() => settleAllCommission(r._id, r.name)} disabled={!r.commissionOwed}>
                        Settle all
                      </button>
                    </div>
                  </div>
                ))}
                {finance.riders.length === 0 && <p style={{ color: 'var(--gray-500)' }}>No riders with commission owed</p>}
              </div>
            )}


            {tab === 'withdrawals' && (
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16, alignItems: 'center' }}>
                  <select value={financeDays} onChange={(e) => setFinanceDays(Number(e.target.value))}>
                    <option value={7}>Last 7 days</option>
                    <option value={14}>Last 14 days</option>
                    <option value={30}>Last 30 days</option>
                    <option value={90}>Last 90 days</option>
                  </select>
                  <button type="button" className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 13 }} onClick={() => loadFinance()}>Refresh</button>
                </div>
                <h3 style={{ fontSize: 16, margin: '0 0 10px' }}>Withdrawals / withdraw history</h3>
                {(finance.withdrawHistory || []).length === 0 ? (
                  <p style={{ color: 'var(--gray-500)', fontSize: 13 }}>No withdraw requests in this period</p>
                ) : (
                  <div className="card" style={{ padding: 0, overflow: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--gray-200)' }}>
                          <th style={{ padding: 10 }}>Date</th>
                          <th style={{ padding: 10 }}>Rider</th>
                          <th style={{ padding: 10 }}>Amount</th>
                          <th style={{ padding: 10 }}>Status</th>
                          <th style={{ padding: 10 }}>Bank</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(finance.withdrawHistory || []).map((w) => (
                          <tr key={w.id || w._id} style={{ borderBottom: '1px solid var(--gray-100)' }}>
                            <td style={{ padding: 10 }}>{w.createdAt ? new Date(w.createdAt).toLocaleString() : '—'}</td>
                            <td style={{ padding: 10 }}>{w.rider?.name || '—'}<div style={{ fontSize: 11, color: 'var(--gray-500)' }}>{w.rider?.phone}</div></td>
                            <td style={{ padding: 10, fontWeight: 700 }}>₦{(w.amount || 0).toLocaleString()}</td>
                            <td style={{ padding: 10 }}><span className="badge">{w.status}</span></td>
                            <td style={{ padding: 10, fontSize: 12 }}>{w.bankSnapshot?.bankName || '—'} · {w.bankSnapshot?.accountNumber || ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

{tab === 'notify' && (
              <div className="card" style={{ maxWidth: 520 }}>
                <h2 style={{ fontSize: 18, marginBottom: 12 }}>In-app notification</h2>
                <form onSubmit={sendNotify}>
                  <div className="form-group"><label>Audience</label>
                    <select
                      value={notifyForm.audience}
                      onChange={async (e) => {
                        const audience = e.target.value;
                        setNotifyForm({ ...notifyForm, audience });
                        setNotifyUserId('');
                        if (audience === 'one_customer' || audience === 'one_rider' || audience === 'one_merchant') {
                          const role = audience.replace('one_', '');
                          try {
                            const res = await api.get(`/api/admin/users-picker?role=${role}`);
                            setAudienceUsers(res.data.users || []);
                          } catch (_) {
                            setAudienceUsers([]);
                          }
                        } else {
                          setAudienceUsers([]);
                        }
                      }}
                    >
                      <option value="all_customers">All customers</option>
                      <option value="all_riders">All riders</option>
                      <option value="all_merchants">All merchants</option>
                      <option value="one_customer">One customer</option>
                      <option value="one_rider">One rider</option>
                      <option value="one_merchant">One merchant</option>
                    </select>
                  </div>
                  {(notifyForm.audience === 'one_customer' || notifyForm.audience === 'one_rider' || notifyForm.audience === 'one_merchant') && (
                    <div className="form-group">
                      <label>Select {notifyForm.audience.replace('one_', '')}</label>
                      <select value={notifyUserId} onChange={(e) => setNotifyUserId(e.target.value)} required>
                        <option value="">— Choose —</option>
                        {audienceUsers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name} · {u.email || u.phone || u.id}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="form-group"><label>Title</label><input required value={notifyForm.title} onChange={(e) => setNotifyForm({ ...notifyForm, title: e.target.value })} /></div>
                  <div className="form-group"><label>Message</label><textarea required rows={4} value={notifyForm.message} onChange={(e) => setNotifyForm({ ...notifyForm, message: e.target.value })} /></div>
                  <button className="btn btn-primary btn-block" disabled={notifySending}>{notifySending ? 'Sending...' : 'Send'}</button>
                </form>
              </div>
            )}

            {tab === 'email' && (
              <div>
                <div className="card" style={{ marginBottom: 20, maxWidth: 560 }}>
                  <h2 style={{ fontSize: 18, marginBottom: 12 }}>Send email</h2>
                  <form onSubmit={sendEmail}>
                    <div className="form-group"><label>Audience</label>
                      <select
                        value={emailForm.audience}
                        onChange={async (e) => {
                          const audience = e.target.value;
                          setEmailForm({ ...emailForm, audience });
                          setEmailUserId('');
                          if (audience === 'one_customer' || audience === 'one_rider' || audience === 'one_merchant') {
                            const role = audience.replace('one_', '');
                            try {
                              const res = await api.get(`/api/admin/users-picker?role=${role}`);
                              setAudienceUsers(res.data.users || []);
                            } catch (_) {
                              setAudienceUsers([]);
                            }
                          } else setAudienceUsers([]);
                        }}
                      >
                        <option value="all_customers">All customers</option>
                        <option value="all_riders">All riders</option>
                        <option value="all_merchants">All merchants</option>
                        <option value="one_customer">One customer</option>
                        <option value="one_rider">One rider</option>
                        <option value="one_merchant">One merchant</option>
                      </select>
                      {(emailForm.audience === 'one_customer' || emailForm.audience === 'one_rider' || emailForm.audience === 'one_merchant') && (
                        <div className="form-group" style={{ marginTop: 12 }}>
                          <label>Select {emailForm.audience.replace('one_', '')}</label>
                          <select value={emailUserId} onChange={(e) => setEmailUserId(e.target.value)} required>
                            <option value="">— Choose —</option>
                            {audienceUsers.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} · {u.email || u.phone || u.id}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                    <div className="form-group"><label>Use template (optional)</label>
                      <select value={emailForm.templateId} onChange={(e) => setEmailForm({ ...emailForm, templateId: e.target.value })}>
                        <option value="">— Custom —</option>
                        {templates.map((tpl) => <option key={tpl._id} value={tpl._id}>{tpl.name}</option>)}
                      </select>
                    </div>
                    {!emailForm.templateId && (
                      <>
                        <div className="form-group"><label>Subject</label><input value={emailForm.subject} onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })} /></div>
                        <div className="form-group"><label>HTML body</label><textarea rows={5} value={emailForm.html} onChange={(e) => setEmailForm({ ...emailForm, html: e.target.value })} placeholder="<p>Hello...</p>" /></div>
                      </>
                    )}
                    <button className="btn btn-primary btn-block" disabled={emailSending}>{emailSending ? 'Sending...' : 'Send email'}</button>
                  </form>
                </div>
                <div className="card" style={{ maxWidth: 560 }}>
                  <h3 style={{ fontSize: 16, marginBottom: 12 }}>Save template</h3>
                  <form onSubmit={saveTemplate}>
                    <div className="form-group"><label>Name</label><input required value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} /></div>
                    <div className="form-group"><label>Subject</label><input required value={tplForm.subject} onChange={(e) => setTplForm({ ...tplForm, subject: e.target.value })} /></div>
                    <div className="form-group"><label>Body (HTML)</label><textarea required rows={4} value={tplForm.body} onChange={(e) => setTplForm({ ...tplForm, body: e.target.value })} /></div>
                    <div className="form-group"><label>Signature</label><textarea rows={2} value={tplForm.signature} onChange={(e) => setTplForm({ ...tplForm, signature: e.target.value })} /></div>
                    <button className="btn btn-primary btn-block">Save template</button>
                  </form>
                  <div style={{ marginTop: 20 }}>
                    {templates.map((tpl) => (
                      <div key={tpl._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--gray-100)', fontSize: 13 }}>
                        <span><strong>{tpl.name}</strong> — {tpl.subject}</span>
                        <button type="button" style={{ background: 'none', color: 'var(--danger)', fontSize: 12 }} onClick={() => deleteTemplate(tpl._id)}>Delete</button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'reports' && (
              <>
              <div className="card" style={{ padding: 14, marginBottom: 16 }}>
                <h3 style={{ fontSize: 15, marginBottom: 8 }}>Period CSV export (jobs + withdrawals)</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                  <input type="date" value={exportFrom} onChange={(e) => setExportFrom(e.target.value)} />
                  <input type="date" value={exportTo} onChange={(e) => setExportTo(e.target.value)} />
                  <button type="button" className="btn btn-primary" onClick={downloadAdminCsv}>Download CSV</button>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16, alignItems: 'center' }}>
                  <select
                    value={reportPeriod || 'custom'}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === 'custom') setReportPeriod('custom');
                      else {
                        setReportPeriod(v);
                        setCustomFrom('');
                        setCustomTo('');
                      }
                    }}
                  >
                    <option value="today">Today</option>
                    <option value="week">This week</option>
                    <option value="month">This month</option>
                    <option value="year">This year</option>
                    <option value="custom">Custom date…</option>
                  </select>
                  {reportPeriod === 'custom' && (
                    <select value={reportDays} onChange={(e) => setReportDays(Number(e.target.value))}>
                      <option value={7}>Last 7 days</option>
                      <option value={14}>Last 14 days</option>
                      <option value={30}>Last 30 days</option>
                      <option value={90}>Last 90 days</option>
                    </select>
                  )}
                  {(reportPeriod === 'custom' || !reportPeriod) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, width: '100%', alignItems: 'center' }}>
                      <label style={{ fontSize: 12, color: 'var(--gray-500)' }}>Year</label>
                      <input type="number" min={2020} max={2100} value={customYear} onChange={(e) => setCustomYear(e.target.value)} style={{ width: 90, padding: '6px 8px', fontSize: 13 }} />
                      <label style={{ fontSize: 12, color: 'var(--gray-500)' }}>Month</label>
                      <input type="number" min={1} max={12} value={customMonth} onChange={(e) => setCustomMonth(e.target.value)} style={{ width: 70, padding: '6px 8px', fontSize: 13 }} placeholder="1-12" />
                      <label style={{ fontSize: 12, color: 'var(--gray-500)' }}>Day</label>
                      <input type="number" min={1} max={31} value={customDay} onChange={(e) => setCustomDay(e.target.value)} style={{ width: 70, padding: '6px 8px', fontSize: 13 }} placeholder="1-31" />
                      <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>or range:</span>
                      <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} style={{ padding: '6px 8px', fontSize: 13 }} />
                      <span style={{ fontSize: 12 }}>→</span>
                      <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} style={{ padding: '6px 8px', fontSize: 13 }} />
                    </div>
                  )}
                  <select value={reportSegment} onChange={(e) => setReportSegment(e.target.value)}>
                    <option value="all">All jobs</option>
                    <option value="cod">Cash on delivery</option>
                    <option value="bank">Bank transfer</option>
                    <option value="map">Map mode</option>
                    <option value="text">Text mode</option>
                    <option value="fleet">Fleet riders</option>
                    <option value="independent">Independent riders</option>
                    <option value="merchant">Merchant (all)</option>
                    <option value="merchant_success">Merchant successful</option>
                    <option value="merchant_fail">Merchant cancelled</option>
                    <option value="guest">Guest bookings (all)</option>
                    <option value="guest_success">Guest successful</option>
                    <option value="guest_fail">Guest cancelled</option>
                    <option value="grouped">Grouped trips</option>
                    <option value="vat">VAT only</option>
                  </select>
                  <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 13 }} onClick={() => loadReport(reportDays, reportSegment, reportPeriod)}>Refresh</button>
                  {user?.role === 'admin' && (
                    <button type="button" className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 13 }} disabled={exportBusy} onClick={exportPdf}>Export PDF</button>
                  )}
                </div>
                {!report ? <p>Loading report...</p> : (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 20 }}>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 22, fontWeight: 800 }}>{report.jobs?.total}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Jobs</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 18, fontWeight: 800 }}>₦{(report.jobs?.revenueAgreed || 0).toLocaleString()}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Agreed revenue</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)' }}>₦{Math.round(report.jobs?.commissionEst || 0).toLocaleString()}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Est. commission</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 22, fontWeight: 800 }}>{report.users?.newCustomers}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>New customers</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 22, fontWeight: 800 }}>{report.users?.newRiders}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>New riders</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 18, fontWeight: 800, color: 'var(--danger)' }}>₦{(report.finance?.commissionOwed || 0).toLocaleString()}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Still owed</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 22, fontWeight: 800 }}>{report.jobs?.merchantJobsTotal || 0}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Merchant jobs</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 22, fontWeight: 800, color: '#166534' }}>{report.jobs?.merchantJobsSuccess || 0}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Merchant successful</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 22, fontWeight: 800, color: '#991b1b' }}>{report.jobs?.merchantJobsFail || 0}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Merchant cancelled</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 22, fontWeight: 800 }}>{report.jobs?.guestJobsTotal || 0}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Guest jobs</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 22, fontWeight: 800, color: '#166534' }}>{report.jobs?.guestJobsSuccess || 0}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Guest successful</div></div>
                      <div className="card" style={{ textAlign: 'center', padding: 14 }}><div style={{ fontSize: 22, fontWeight: 800, color: '#991b1b' }}>{report.jobs?.guestJobsFail || 0}</div><div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Guest cancelled</div></div>
                    </div>
                    {report.compare && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
                        <div className="card" style={{ padding: 12 }}>
                          <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Jobs vs prior period</div>
                          <div style={{ fontSize: 20, fontWeight: 800 }}>
                            {report.compare.jobs?.current}
                            <ChangeBadge pct={report.compare.jobs?.changePct} />
                          </div>
                        </div>
                        <div className="card" style={{ padding: 12 }}>
                          <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Revenue vs prior</div>
                          <div style={{ fontSize: 18, fontWeight: 800 }}>
                            ₦{(report.compare.revenue?.current || 0).toLocaleString()}
                            <ChangeBadge pct={report.compare.revenue?.changePct} />
                          </div>
                        </div>
                        <div className="card" style={{ padding: 12 }}>
                          <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>Commission vs prior</div>
                          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--primary)' }}>
                            ₦{Math.round(report.compare.commission?.current || 0).toLocaleString()}
                            <ChangeBadge pct={report.compare.commission?.changePct} />
                          </div>
                        </div>
                      </div>
                    )}

                    {report.series?.length > 0 && (
                      <div style={{ marginBottom: 16, width: '100%' }}>
                        <BarChart
                          title={`Jobs per day (${report.periodDays}d · ${report.segment || 'all'})`}
                          data={report.series.map((s) => ({
                            label: s.date.slice(5),
                            value: s.jobs,
                          }))}
                          color="#0d6b3a"
                          height={140}
                        />
                      </div>
                    )}
                    {report.series?.length > 0 && (
                      <div style={{ marginBottom: 16 }}>
                        <BarChart
                          title="Agreed revenue per day (₦)"
                          data={report.series.map((s) => ({
                            label: s.date.slice(5),
                            value: s.revenue,
                          }))}
                          color="#2563eb"
                          height={140}
                        />
                      </div>
                    )}
                    {report.series?.length > 0 && (
                      <div style={{ marginBottom: 16, width: '100%' }}>
                        <BarChart
                          title="Rider commission per day (₦)"
                          data={report.series.map((s) => ({
                            label: s.date.slice(5),
                            value: s.commission || 0,
                          }))}
                          color="#0d6b3a"
                          height={140}
                        />
                      </div>
                    )}
                    {report.series?.length > 0 && (
                      <div style={{ marginBottom: 16, width: '100%' }}>
                        <BarChart
                          title="Merchant commission per day (₦)"
                          data={report.series.map((s) => ({
                            label: s.date.slice(5),
                            value: s.merchantCommission || 0,
                          }))}
                          color="#7c3aed"
                          height={140}
                        />
                      </div>
                    )}
                    {report.series?.length > 0 && (
                      <div style={{ marginBottom: 16, width: '100%' }}>
                        <BarChart
                          title="VAT collected per day (₦)"
                          data={report.series.map((s) => ({
                            label: s.date.slice(5),
                            value: s.vat || 0,
                          }))}
                          color="#0369a1"
                          height={140}
                        />
                      </div>
                    )}

                    {(report.vatRows || []).length > 0 && (
                      <div className="card" style={{ padding: 12, marginBottom: 16, overflowX: 'auto' }}>
                        <h3 style={{ fontSize: 15, marginBottom: 10 }}>
                          VAT collections{report.segment === 'vat' ? ' (filtered)' : ''}
                        </h3>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 480 }}>
                          <thead>
                            <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--gray-200)' }}>
                              <th style={{ padding: '8px 6px' }}>Booking ID</th>
                              <th style={{ padding: '8px 6px' }}>Role</th>
                              <th style={{ padding: '8px 6px' }}>Name</th>
                              <th style={{ padding: '8px 6px' }}>VAT</th>
                              <th style={{ padding: '8px 6px' }}>Date</th>
                            </tr>
                          </thead>
                          <tbody>
                            {report.vatRows.map((row) => (
                              <tr key={row.jobMongoId || row.jobId} style={{ borderBottom: '1px solid var(--gray-100)' }}>
                                <td style={{ padding: '8px 6px', fontWeight: 600 }}>{row.jobId}</td>
                                <td style={{ padding: '8px 6px', textTransform: 'capitalize' }}>{row.userRole}</td>
                                <td style={{ padding: '8px 6px' }}>{row.userName}</td>
                                <td style={{ padding: '8px 6px' }}>₦{(row.vatAmount || 0).toLocaleString()}</td>
                                <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>
                                  {row.collectedAt ? new Date(row.collectedAt).toLocaleString() : '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginBottom: 16 }}>
                      <HorizontalBars title="By payment method" entries={report.jobs?.byPayment || {}} color="#0d6b3a" />
                      <HorizontalBars title="By booking mode" entries={report.jobs?.byMode || {}} color="#7c3aed" />
                      <HorizontalBars title="By package size" entries={report.jobs?.bySize || {}} color="#b45309" />
                    </div>

                    <div className="card">
                      <h3 style={{ fontSize: 15, marginBottom: 12 }}>Jobs by status</h3>
                      {Object.entries(report.jobs?.byStatus || {}).map(([k, v]) => (
                        <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 14, borderBottom: '1px solid var(--gray-100)' }}>
                          <span style={{ textTransform: 'capitalize' }}>{k.replace('_', ' ')}</span><strong>{v}</strong>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
              </>
            )}

            {tab === 'settings' && (
              <div>

                {(isAdmin || can('dataTools')) && (
                <div className="card" style={{ padding: 12, marginBottom: 16, maxWidth: 560 }}>
                  <strong style={{ fontSize: 13 }}>Data tools</strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                    <button type="button" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => purgeDataCategory('kyc_docs')}>Clear all KYC media</button>
                    <button type="button" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => purgeDataCategory('bike_docs')}>Clear all bike documents</button>
                    <button type="button" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => purgeDataCategory('job_media')}>Clear all job media</button>
                    <button type="button" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => purgeDataCategory('withdrawals')}>Clear all withdraw records</button>
                    <button type="button" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => purgeDataCategory('notifications')}>Clear all notifications</button>
                  </div>
                  <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--gray-200)' }}>
                    <strong style={{ fontSize: 13 }}>Delete jobs</strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8, alignItems: 'center' }}>
                      <button type="button" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px', borderColor: '#b91c1c', color: '#b91c1c' }} onClick={deleteAllJobs}>
                        Delete ALL jobs
                      </button>
                      <input
                        value={deleteJobCode}
                        onChange={(e) => setDeleteJobCode(e.target.value)}
                        placeholder="Job ID e.g. ZD-1234-ABCD"
                        style={{ padding: '6px 10px', fontSize: 13, minWidth: 180, flex: '1 1 160px' }}
                      />
                      <button type="button" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={deleteJobByCode}>
                        Delete this job
                      </button>
                    </div>
                  </div>
                  <p style={{ fontSize: 11, color: 'var(--gray-500)', marginTop: 8, marginBottom: 0 }}>Use carefully. Delete job works for corridor / any active job.</p>
                </div>
                )}

              <div className="card" style={{ maxWidth: 560 }}>
                <h2 style={{ fontSize: 18, marginBottom: 16 }}>Platform settings</h2>
                <form onSubmit={saveSettings}>
                  <div className="form-group"><label>Platform name</label>
                    <input value={platformName} onChange={(e) => setPlatformName(e.target.value)} />
                  </div>
                  <div className="form-group"><label>Logo</label>
                    {logoUrl && <img src={logoUrl} alt="logo" style={{ height: 48, marginBottom: 8, borderRadius: 8 }} />}
                    <input type="file" accept="image/*" onChange={onLogoFile} />
                    <input style={{ marginTop: 8 }} placeholder="Or paste logo URL" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} />
                  </div>
                  <hr style={{ margin: '16px 0', border: 'none', borderTop: '1px solid var(--gray-200)' }} />
                  <h3 style={{ fontSize: 15, marginBottom: 12 }}>Bank transfer</h3>
                  <div className="form-group"><label>Bank name</label><input value={bankForm.bankName} onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })} required /></div>
                  <div className="form-group"><label>Account name</label><input value={bankForm.accountName} onChange={(e) => setBankForm({ ...bankForm, accountName: e.target.value })} required /></div>
                  <div className="form-group"><label>Account number</label><input value={bankForm.accountNumber} onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })} required /></div>
                  <div className="form-group"><label>Commission %</label><input type="number" min={1} max={40} value={commissionPct} onChange={(e) => setCommissionPct(e.target.value)} /></div>
                  <hr style={{ margin: '16px 0', border: 'none', borderTop: '1px solid var(--gray-200)' }} />
                  <h3 style={{ fontSize: 15, marginBottom: 12 }}>Map stack</h3>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, marginBottom: 12 }}>
                    <input type="checkbox" checked={mapBookingEnabled} onChange={(e) => setMapBookingEnabled(e.target.checked)} />
                    Enable map booking (when OFF, all new jobs are text mode)
                  </label>
                  <div className="form-group" style={{ marginTop: 8 }}>
                    <label>Map stack default</label>
                    <select
                      value={mapStackDefault}
                      onChange={(e) => setMapStackDefault(e.target.value)}
                      style={{ width: '100%', padding: 10, borderRadius: 8 }}
                    >
                      <option value="tomtom_osrm_hybrid">TomTom visual + OSRM routing (tomtom_osrm_hybrid)</option>
                      <option value="tomtom_full">TomTom full — tiles + search + TomTom routing (tomtom_full)</option>
                      <option value="osrm_osm">OSM/Carto + Nominatim + OSRM (osrm_osm)</option>
                      <option value="osm_tomtom_routing">OSM/Carto + Nominatim + TomTom routing (osm_tomtom_routing)</option>
                    </select>
                    <p style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 6 }}>
                      Full: TomTom draws the map, search, and calculates road distance/route.
                      Hybrid: TomTom draws the map and search; distance/route use local OSRM. OSM+OSRM: MAP_TILE_URL + Nominatim + OSRM. OSM+TomTom routing: MAP_TILE_URL + Nominatim + TomTom routes (better control for motorcycle-style paths; lower TomTom routing cost).
                    </p>
                  </div>
                  <div className="form-group" style={{ marginTop: 12 }}>
                    <label>Merchant own-goods commission %</label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={100}
                      value={merchantSelfDeliveryCommissionPercent}
                      onChange={(e) => setMerchantSelfDeliveryCommissionPercent(e.target.value)}
                    />
                    <p style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                      Default 7.5% when merchants book delivery of their own goods (plus VAT if set). Per-merchant override available on merchant commission fields.
                    </p>
                  </div>
                  <div className="form-group"><label>ETA calibration (1.5–2.0)</label>
                    <input type="number" min={1.5} max={2} step={0.05} value={etaCalibration} onChange={(e) => setEtaCalibration(e.target.value)} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div className="form-group"><label>Base fare ₦</label><input type="number" value={mapPricing.baseFare} onChange={(e) => setMapPricing({ ...mapPricing, baseFare: Number(e.target.value) })} /></div>
                    <div className="form-group"><label>Rate per km ₦</label><input type="number" value={mapPricing.ratePerKm} onChange={(e) => setMapPricing({ ...mapPricing, ratePerKm: Number(e.target.value) })} /></div>
                    <div className="form-group"><label>Included km</label><input type="number" value={mapPricing.includedKm} onChange={(e) => setMapPricing({ ...mapPricing, includedKm: Number(e.target.value) })} /></div>
                    <div className="form-group"><label>Minimum fare ₦</label><input type="number" value={mapPricing.minimumFare} onChange={(e) => setMapPricing({ ...mapPricing, minimumFare: Number(e.target.value) })} /></div>
                  </div>
                  <div className="form-group"><label>Rider live marker image URL (Cloudinary)</label>
                    <input value={riderMarkerUrl} onChange={(e) => setRiderMarkerUrl(e.target.value)} placeholder="https://res.cloudinary.com/..." />
                    <input type="file" accept="image/*" style={{ marginTop: 6 }} onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const { uploadImage } = await import('../../services/upload');
                        const url = await uploadImage(file, 'zumadash/markers');
                        setRiderMarkerUrl(url);
                        setMessage('Marker uploaded — Save settings to apply');
                      } catch (err) {
                        setMessage(err.response?.data?.message || 'Marker upload failed');
                      }
                    }} />
                  </div>
                  <hr style={{ margin: '16px 0', border: 'none', borderTop: '1px solid var(--gray-200)' }} />
                  <h3 style={{ fontSize: 15, marginBottom: 12 }}>VAT & commission tiers</h3>
                  <div className="form-group"><label>VAT % (0 = no VAT)</label>
                    <input type="number" min={0} max={40} step={0.5} value={vatPercent} onChange={(e) => setVatPercent(e.target.value)} />
                  </div>
                  <div className="form-group"><label>All independent riders commission % (blank = use global)</label>
                    <input type="number" min={0} max={40} value={allIndepPct} onChange={(e) => setAllIndepPct(e.target.value)} placeholder="e.g. 15" />
                  </div>
                  <div className="form-group"><label>All merchants / fleets commission % (blank = use global)</label>
                    <input type="number" min={0} max={40} value={allMerchPct} onChange={(e) => setAllMerchPct(e.target.value)} placeholder="e.g. 12" />
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--gray-500)', marginBottom: 12 }}>
                    Global commission is above. Per-rider / per-merchant overrides: open rider or merchant detail.
                  </p>
                  <hr style={{ margin: '16px 0', border: 'none', borderTop: '1px solid var(--gray-200)' }} />
                  <h3 style={{ fontSize: 15, marginBottom: 12 }}>Communication providers</h3>
                  <div className="form-group">
                    <label>WhatsApp provider</label>
                    <select value={messagingProvider} onChange={(e) => setMessagingProvider(e.target.value)}>
                      <option value="bird">Bird (default)</option>
                      <option value="zoho">Zoho CPaaS</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Email provider</label>
                    <select value={emailProvider} onChange={(e) => setEmailProvider(e.target.value)}>
                      <option value="bird">Bird (default)</option>
                      <option value="zoho">Zoho CPaaS / ZeptoMail</option>
                    </select>
                    <p style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 6 }}>
                      Keys stay in server .env. WhatsApp: BIRD_* or ZOHO_CPAAS_* + templates. Email Zoho: ZOHO_SMTP_* (smtp.zeptomail.com) or ZOHO_CPAAS_API_KEY + ZOHO_FROM_EMAIL on a verified domain.
                    </p>
                  </div>
                  {priceBands && (
                    <>
                      <hr style={{ margin: '16px 0', border: 'none', borderTop: '1px solid var(--gray-200)' }} />
                      <h3 style={{ fontSize: 15, marginBottom: 12 }}>Suggested price bands (₦)</h3>
                      {['same_zone', 'neighbouring', 'cross_zone'].map((zone) => (
                        <div key={zone} style={{ marginBottom: 12 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, textTransform: 'capitalize' }}>{zone.replace('_', ' ')}</div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            {['small', 'medium', 'large'].map((size) => (
                              <div key={size} style={{ flex: 1 }}>
                                <label style={{ fontSize: 11 }}>{size}</label>
                                <input type="number" value={priceBands[zone]?.[size] || 0} onChange={(e) => setBand(zone, size, e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--gray-200)' }} />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                  <hr style={{ margin: '16px 0', border: 'none', borderTop: '1px solid var(--gray-200)' }} />
                  <h3 style={{ fontSize: 15, marginBottom: 12 }}>Security policy</h3>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                    <input type="checkbox" checked={requireWhatsappForLogin} onChange={(e) => setRequireWhatsappForLogin(e.target.checked)} />
                    Require WhatsApp verification before login access
                  </label>
                  <div className="form-group">
                    <label>Max concurrent sessions</label>
                    <input type="number" min={1} max={10} value={maxSessions} onChange={(e) => setMaxSessions(Number(e.target.value))} />
                  </div>
                  <div className="form-group">
                    <label>Max failed login attempts</label>
                    <input type="number" min={3} max={20} value={maxLoginAttempts} onChange={(e) => setMaxLoginAttempts(Number(e.target.value))} />
                  </div>
                  <div className="form-group">
                    <label>Lockout minutes</label>
                    <input type="number" min={1} max={120} value={lockoutMinutes} onChange={(e) => setLockoutMinutes(Number(e.target.value))} />
                  </div>
                  <div className="form-group">
                    <label>Auto-freeze fraud score threshold</label>
                    <input type="number" min={5} max={200} value={fraudAutoFreezeScore} onChange={(e) => setFraudAutoFreezeScore(Number(e.target.value))} />
                  </div>
                  <hr style={{ margin: '16px 0', border: 'none', borderTop: '1px solid var(--gray-200)' }} />
                  <h3 style={{ fontSize: 15, marginBottom: 12 }}>Withdrawals (riders & merchants)</h3>
                  <div className="form-group">
                    <label>Withdrawal frequency</label>
                    <select
                      value={withdrawalFrequency}
                      onChange={(e) => setWithdrawalFrequency(e.target.value)}
                    >
                      <option value="anytime">Anytime</option>
                      <option value="daily">Once per day</option>
                      <option value="weekly">Once per week</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary btn-block" disabled={settingsSaving}>{settingsSaving ? 'Saving...' : 'Save settings'}</button>
                </form>
              </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
