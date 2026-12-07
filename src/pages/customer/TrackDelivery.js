import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import RoleNavbar from '../../components/RoleNavbar';
import api from '../../services/api';
import { ensureLocationForMap } from '../../utils/geo';
import DeliveryMap from '../../components/map/DeliveryMap';
import JobMediaGallery from '../../components/JobMediaGallery';
import { joinJobRoom, leaveJobRoom } from '../../services/socket';
import { uploadImage } from '../../services/upload';

const statusSteps = [
  'pending_payment_approval',
  'pending_offers',
  'accepted',
  'live',
  'picked',
  'pending_clearance',
  'completed',
];

const TrackDelivery = () => {
  const { t } = useI18n();
  const formatStatus = (s) => {
    if (!s) return '';
    const key = `status.${s}`;
    const translated = t(key);
    return translated === key ? String(s).replace(/_/g, ' ') : translated;
  };
  const { id } = useParams();
  const navigate = useNavigate();
  const [saveMoneyMode, setSaveMoneyMode] = useState('user_choice');
  const [showRemoteEntry, setShowRemoteEntry] = useState(true);
  const [strictStopSequence, setStrictStopSequence] = useState(false);
  const { user } = useAuth();
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [disputeReasons, setDisputeReasons] = useState([]);
  const [reportReasonId, setReportReasonId] = useState('');
  const [reportNote, setReportNote] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState('');
  const [cancelReasons, setCancelReasons] = useState([]);
  const [cancelReasonId, setCancelReasonId] = useState('');
  const [cancelNote, setCancelNote] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelMsg, setCancelMsg] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const [liveLoc, setLiveLoc] = useState(null);
  const [liveMeta, setLiveMeta] = useState(null); // remaining km/eta from stream
  const [activeLegGeometry, setActiveLegGeometry] = useState(null); // Step 8 leg A
  const [mapFullscreen, setMapFullscreen] = useState(false);
  const [mapMeta, setMapMeta] = useState({ tileUrl: '', riderMarkerUrl: '' }); // { type: 'image'|'video', url }
  const [counterDraft, setCounterDraft] = useState({}); // offerId -> amount
  const [riderReoffer, setRiderReoffer] = useState({}); // offerId -> amount
  const [remainingRef, setRemainingRef] = useState('');
  const [remainingBusy, setRemainingBusy] = useState(false);
  const [nowTs, setNowTs] = useState(Date.now());
  const [bankDetails, setBankDetails] = useState({ bankName: '', accountName: '', accountNumber: '' });


  const fetchJob = async () => {
    try {
      const res = await api.get(`/api/jobs/${id}`);
      setJob(res.data.job);
      setError('');
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message || 'Could not load job';
      if (status === 403) {
        setError(
          msg === 'Not authorized'
            ? 'You no longer have access to this delivery (it may have been declined or reassigned).'
            : msg
        );
      } else {
        setError(msg);
      }
      setJob(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/api/settings');
        setSaveMoneyMode(res.data.settings?.grouping?.saveMoneyMode || 'user_choice');
        setShowRemoteEntry(res.data.settings?.grouping?.showRemoteEntryOnRiderStops !== false);
        setStrictStopSequence(res.data.settings?.grouping?.strictStopSequence === true);
      } catch (_) {}
    })();
  }, []);

  useEffect(() => {
    fetchJob();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const t = setInterval(() => setNowTs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    api.get('/api/settings').then((r) => {
      const bd = r.data.settings?.bankDetails || r.data.bankDetails;
      if (bd) setBankDetails({
        bankName: bd.bankName || '',
        accountName: bd.accountName || '',
        accountNumber: bd.accountNumber || '',
      });
    }).catch(() => {});
  }, []);

  useEffect(() => {
    api.get('/api/map/config')
      .then((res) => {
        setMapMeta({
          tileUrl: res.data.mapTileUrl || '',
          riderMarkerUrl: res.data.riderMarkerUrl || '',
        });
      })
      .catch(() => {});
  }, []);

  // Subscribe to live rider position (customer, rider, admin, merchant)
  useEffect(() => {
    if (!job) return undefined;
    const hasPrimary =
      job.pickup?.coordinates?.lat != null && job.dropoff?.coordinates?.lat != null;
    const hasStopCoords =
      Array.isArray(job.stops) &&
      job.stops.some((st) => st?.coordinates?.lat != null && st?.coordinates?.lng != null);
    // Track whenever map mode, primary pins, or any stop has coordinates (mixed/batch)
    if (job.locationMode !== 'map' && !hasPrimary && !hasStopCoords) return undefined;
    // Stream rider marker/route from LIVE until delivered (picked still in progress)
    if (!['live', 'picked'].includes(job.status)) {
      return undefined;
    }
    const jobId = job.jobId;
    if (job.riderLastLocation?.lat != null) {
      setLiveLoc({
        lat: job.riderLastLocation.lat,
        lng: job.riderLastLocation.lng,
        updatedAt: job.riderLastLocation.updatedAt,
      });
    }
    if (job.activeLegGeometry) {
      setActiveLegGeometry(job.activeLegGeometry);
    }
    const s = joinJobRoom(jobId);
    const onLoc = (payload) => {
      if (payload?.jobId && payload.jobId !== jobId) return;
      if (payload?.lat == null) return;
      setLiveLoc({ lat: payload.lat, lng: payload.lng, updatedAt: payload.updatedAt });
      setLiveMeta({
        remainingKm: payload.remainingKm ?? payload.remainingKmApprox,
        displayRemainingSec: payload.displayRemainingSec,
        remainingSec: payload.remainingSec,
        leg: payload.leg,
      });
      if (payload.activeLegGeometry) {
        setActiveLegGeometry(payload.activeLegGeometry);
      }
    };
    s.on('rider_location', onLoc);
    return () => {
      s.off('rider_location', onLoc);
      leaveJobRoom(jobId);
    };
  }, [job?.jobId, job?.locationMode, job?.status, job?.pickup?.coordinates?.lat]);

  // Rider device: push GPS every 4s until delivered
  useEffect(() => {
    if (!job || !user) return undefined;
    const riderId = job.rider?._id || job.rider;
    const iAmRider = user.role === 'rider' && String(riderId) === String(user.id || user._id);
    if (!iAmRider) return undefined;
    const hasPrimary =
      job.pickup?.coordinates?.lat != null && job.dropoff?.coordinates?.lat != null;
    const hasStopCoords =
      Array.isArray(job.stops) &&
      job.stops.some((st) => st?.coordinates?.lat != null && st?.coordinates?.lng != null);
    if (job.locationMode !== 'map' && !hasPrimary && !hasStopCoords) return undefined;
    if (!['live', 'picked'].includes(job.status)) return undefined;
    if (!navigator.geolocation) {
      console.warn('Geolocation not available');
      setMessage((m) => m || 'Enable location to share your position on the map.');
      return undefined;
    }
    let watchId = null;
    const pushCoords = async (lat, lng) => {
      try {
        await api.post(`/api/jobs/${job._id}/location`, { lat, lng });
      } catch (e) {
        console.warn('location push failed', e?.response?.data || e.message);
      }
    };
    // Continuous watch for smoother marker movement + 4s backup interval
    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        pushCoords(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => console.warn('geolocation error', err.message),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );
    const id = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        (pos) => pushCoords(pos.coords.latitude, pos.coords.longitude),
        () => {},
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
      );
    }, 4000);
    return () => {
      clearInterval(id);
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
    };
  }, [job?._id, job?.status, job?.locationMode, job?.rider, user]);


  const onProofSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofFile(file);
    setProofPreview(URL.createObjectURL(file));
  };

  const updateStatus = async (status) => {
    setActionLoading(true);
    setMessage('');
    try {
      // Map jobs: must have GPS on before LIVE (and keep sharing while live/picked)
      if (
        status === 'live' &&
        (job.locationMode === 'map' || (job.pickup?.coordinates?.lat && job.dropoff?.coordinates?.lat))
      ) {
        try {
          await ensureLocationForMap('going LIVE on a map job');
        } catch (geoErr) {
          setMessage(geoErr.message || 'Enable device location to go LIVE on map jobs.');
          setActionLoading(false);
          return;
        }
      }
      let photoUrl = null;
      if (['live', 'picked', 'delivered', 'pending_clearance'].includes(status)) {
        if (!proofFile) {
          setMessage('Please attach a proof photo before updating status.');
          setActionLoading(false);
          return;
        }
        photoUrl = await uploadImage(proofFile, `zumadash/proof/${status}`);
      }
      await api.put(`/api/jobs/${id}/status`, { status, photo: photoUrl });
      setMessage(`Status updated to ${status}`);
      setProofFile(null);
      setProofPreview(null);
      fetchJob();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to update status');
    } finally {
      setActionLoading(false);
    }
  };

  /** Step 2 client mirror: drop needs pickups for same leg done */
  const pickupsDoneForStop = (stops, stop) => {
    if (!stop || stop.type !== 'dropoff') return true;
    const list = Array.isArray(stops) ? stops : [];
    const jid = stop.jobId != null && stop.jobId !== '' ? String(stop.jobId) : null;
    const pickups = jid
      ? list.filter((x) => x.type === 'pickup' && x.jobId != null && String(x.jobId) === jid)
      : list.filter((x) => x.type === 'pickup');
    if (!pickups.length) return true;
    return pickups.every((x) => (x.status || 'pending') === 'completed');
  };

  const isStopEligibleToMark = (stops, stop) => {
    if (!stop) return false;
    if ((stop.status || 'pending') === 'completed') return false;
    if (stop.type === 'dropoff' && !pickupsDoneForStop(stops, stop)) return false;
    return true;
  };

  /**
   * Step 3 – complete a specific stop (sequence) or next eligible if omitted.
   * Solo single-stop jobs still use classic status pipeline.
   */
  const completeNextStop = async (targetStop) => {
    if (!job) return;
    if (!(job.isMultiStop || job.bundleId || job.batchScoped)) {
      const st = job.status;
      if (st === 'accepted' || st === 'live') {
        return updateStatus('picked');
      }
      if (st === 'picked') {
        return updateStatus('pending_clearance');
      }
      setMessage('Use Start (LIVE), then Mark PICKED, then Mark DELIVERED for this single-stop job.');
      return;
    }
    if (targetStop && !isStopEligibleToMark(job.stops || [], targetStop)) {
      setMessage("Mark this parcel's pickup before its drop-off.");
      return;
    }
    setActionLoading(true);
    setMessage('');
    try {
      if (
        job.locationMode === 'map' ||
        (job.pickup?.coordinates?.lat && job.dropoff?.coordinates?.lat)
      ) {
        try {
          const { requestDeviceLocation } = await import('../../utils/geo');
          const coords = await requestDeviceLocation({ timeout: 8000, maximumAge: 60000 });
          if (coords && coords.lat != null) {
            try {
              await api.post(`/api/jobs/${id}/location`, {
                lat: coords.lat,
                lng: coords.lng,
              });
            } catch (_) {}
          }
        } catch (_) {
          /* ignore timeout — stop can still be completed */
        }
      }
      let photoUrl = null;
      if (proofFile) {
        photoUrl = await uploadImage(proofFile, 'zumadash/proof/stop');
      }
      const body = { photo: photoUrl };
      if (targetStop && targetStop.sequence != null) {
        body.sequence = targetStop.sequence;
      }
      const res = await api.put(`/api/jobs/${id}/complete-stop`, body);
      setMessage(res.data.message || 'Stop completed');
      setProofFile(null);
      setProofPreview(null);
      fetchJob();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to complete stop');
    } finally {
      setActionLoading(false);
    }
  };

  const acceptOffer = async (offerId) => {
    setActionLoading(true);
    try {
      await api.post(`/api/jobs/${id}/accept-offer`, { offerId });
      setMessage('Offer accepted! Rider assigned.');
      fetchJob();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to accept offer');
    } finally {
      setActionLoading(false);
    }
  };

  const sendCounter = async (offerId) => {
    const amount = Number(counterDraft[offerId]);
    if (!amount) {
      setMessage('Enter a counter amount');
      return;
    }
    setActionLoading(true);
    try {
      await api.post(`/api/jobs/${id}/counter-offer`, { offerId, amount });
      setMessage('Counter-offer sent');
      setCounterDraft((d) => ({ ...d, [offerId]: '' }));
      fetchJob();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Counter failed');
    } finally {
      setActionLoading(false);
    }
  };

  const respondCounter = async (offerId, action) => {
    setActionLoading(true);
    try {
      const body = { offerId, action };
      if (action === 'counter') {
        body.amount = Number(riderReoffer[offerId]);
        if (!body.amount) {
          setMessage('Enter a new offer amount');
          setActionLoading(false);
          return;
        }
      }
      await api.post(`/api/jobs/${id}/respond-counter`, body);
      setMessage(action === 'accept' ? 'Counter accepted' : action === 'decline' ? 'Declined' : 'New offer sent');
      fetchJob();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}>Loading...</div>;
  if (error) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--gray-50)' }}>
        <RoleNavbar />
        <div style={{ padding: 40, textAlign: 'center', maxWidth: 420, margin: '0 auto' }}>
          <p style={{ color: 'var(--danger)', marginBottom: 16 }}>{error}</p>
          <Link
            to={user?.role === 'rider' ? '/rider' : user?.role === 'admin' || user?.role === 'manager' ? '/admin' : '/my-deliveries'}
            style={{ color: 'var(--primary)', fontWeight: 700 }}
          >
            ← Back to dashboard
          </Link>
        </div>
      </div>
    );
  }
  if (!job) return null;

  const currentIdx = statusSteps.indexOf(job.status);
  const riderId = job.rider?._id || job.rider;
  const isRider = user?.role === 'rider' && String(riderId) === String(user?.id || user?._id);
  // True multi-stop / grouped batch only — solo jobs get synthetic pickup+dropoff in stops[]
  // for display/map and must NOT use complete-stop (server requires isMultiStop or bundleId).
  const usesSequentialStops = !!(
    job &&
    (job.isMultiStop || job.bundleId || job.batchScoped)
  );
  const isCustomer = user?.role === 'customer';
  const isAdmin = user?.role === 'admin';

  const openMedia = (url, type = 'image') => {
    if (!url) return;
    setLightbox({ url, type });
  };

  const collectMedia = () => {
    const items = [];
    (job.pickup?.photos || []).forEach((u) => items.push({ url: u, type: 'image', label: 'Pickup' }));
    (job.dropoff?.photos || []).forEach((u) => items.push({ url: u, type: 'image', label: 'Drop-off' }));
    if (job.bookingVideo) items.push({ url: job.bookingVideo, type: 'video', label: 'Booking video' });
    if (job.proofPhotos?.live) items.push({ url: job.proofPhotos.live, type: 'image', label: 'LIVE proof' });
    if (job.proofPhotos?.picked) items.push({ url: job.proofPhotos.picked, type: 'image', label: 'PICKED proof' });
    if (job.proofPhotos?.delivered) items.push({ url: job.proofPhotos.delivered, type: 'image', label: 'Delivered proof' });
    return items;
  };

  const voiceUrl = job.bookingVoiceNote || job.pickup?.voiceNote || job.dropoff?.voiceNote;

  const avatar = (person) => {
    if (person?.profilePhoto) {
      return (
        <img
          src={person.profilePhoto}
          alt=""
          style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover' }}
        />
      );
    }
    return (
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: '50%',
          background: 'var(--gray-200)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          fontSize: 14,
          color: 'var(--gray-500)',
        }}
      >
        {(person?.name || 'R')[0].toUpperCase()}
      </div>
    );
  };


  const remainingBal = Number(job.remainingBalance) || 0;
  // Card stays up while any remaining balance is due (including after rider steps away)
  const hasRemaining =
    remainingBal > 0 &&
    (job.status === 'pending_payment_approval' || !!job.remainingPaymentRiderDeclined);
  const deadlineMs = job.remainingPaymentDeadline ? new Date(job.remainingPaymentDeadline).getTime() : 0;
  const secsLeft = deadlineMs ? Math.max(0, Math.floor((deadlineMs - nowTs) / 1000)) : 0;
  const mm = String(Math.floor(secsLeft / 60)).padStart(2, '0');
  const ss = String(secsLeft % 60).padStart(2, '0');
  const canDecline = hasRemaining && secsLeft === 0 && user?.role === 'rider';
  const isCustomerUser = user && job.customer && String(job.customer._id || job.customer) === String(user._id || user.id);

  const submitRemaining = async () => {
    setRemainingBusy(true);
    setMessage('');
    try {
      const res = await api.post(`/api/jobs/${job._id}/submit-remaining-payment`, {
        paymentReference: remainingRef,
      });
      setJob(res.data.job);
      setMessage('Remaining payment submitted — waiting for admin approval.');
    } catch (e) {
      setMessage(e.response?.data?.message || 'Could not submit remaining payment');
    } finally {
      setRemainingBusy(false);
    }
  };

  const declineRemaining = async () => {
    setRemainingBusy(true);
    try {
      const res = await api.post(`/api/jobs/${job._id}/decline-remaining`);
      const msg = res.data?.message || 'You declined this job. You may accept another delivery.';
      // Rider is no longer assigned — leave track page (avoids "Not authorized" empty screen)
      navigate('/rider', { replace: true, state: { flash: msg } });
    } catch (e) {
      setMessage(e.response?.data?.message || 'Could not decline');
      setRemainingBusy(false);
    }
  };



  const loadDisputeReasons = async () => {
    try {
      const res = await api.get('/api/jobs/dispute-reasons');
      setDisputeReasons(res.data.reasons || []);
      if (res.data.reasons?.length && !reportReasonId) {
        setReportReasonId(res.data.reasons[0].id);
      }
    } catch (_) {
      setDisputeReasons([]);
    }
  };

  const openReportPanel = async () => {
    setReportMsg('');
    setReportOpen(true);
    await loadDisputeReasons();
  };

  const handleReportJob = async () => {
    if (!job?._id || !reportReasonId) {
      setReportMsg('Select a reason');
      return;
    }
    if (!window.confirm('Submit a report on this delivery? Support will review.')) return;
    setReportBusy(true);
    setReportMsg('');
    try {
      const res = await api.post(`/api/jobs/${job._id}/report`, {
        reasonId: reportReasonId,
        note: reportNote,
      });
      setReportMsg(res.data.message || 'Report submitted');
      setReportOpen(false);
      if (typeof fetchJob === 'function') await fetchJob();
      else window.location.reload();
    } catch (err) {
      setReportMsg(err.response?.data?.message || err.message || 'Report failed');
    } finally {
      setReportBusy(false);
    }
  };

  const loadCancelReasons = async () => {
    try {
      const res = await api.get('/api/jobs/cancel-reasons');
      setCancelReasons(res.data.reasons || []);
      if (res.data.reasons?.length && !cancelReasonId) {
        setCancelReasonId(res.data.reasons[0].id);
      }
    } catch (_) {
      setCancelReasons([]);
    }
  };

  const openCancelPanel = async () => {
    setCancelMsg('');
    setCancelOpen(true);
    await loadCancelReasons();
  };

  const handleCancelJob = async () => {
    if (!job?._id || !cancelReasonId) {
      setCancelMsg('Select a reason');
      return;
    }
    if (
      !window.confirm(
        job?.rider
          ? 'Cancel this delivery? A rider compensation fine may apply; the rest returns as wallet credit.'
          : 'Cancel this delivery? Bank payments are returned as wallet credit (VAT may be retained).'
      )
    ) {
      return;
    }
    setCancelBusy(true);
    setCancelMsg('');
    try {
      const res = await api.post(`/api/jobs/${job._id}/cancel`, {
        reasonId: cancelReasonId,
        note: cancelNote,
      });
      setCancelMsg(res.data.message || 'Cancelled');
      setCancelOpen(false);
      // refresh job
      if (typeof fetchJob === 'function') await fetchJob();
      else if (typeof loadJob === 'function') await loadJob();
      else window.location.reload();
    } catch (err) {
      setCancelMsg(err.response?.data?.message || err.message || 'Cancel failed');
    } finally {
      setCancelBusy(false);
    }
  };


  return (
    <div style={{ minHeight: '100vh', background: 'var(--gray-50)' }}>
      <RoleNavbar />
      <div className="container" style={{ padding: '24px 16px', maxWidth: 640 }}>
        <Link to={isRider ? '/rider' : isAdmin ? '/admin' : user?.role === 'merchant' ? '/merchant' : '/my-deliveries'} style={{ color: 'var(--primary)', fontWeight: 600, fontSize: 14 }}>
          ← Back
        </Link>

        {message && (
          <div style={{ background: '#e0f2fe', color: '#075985', padding: 12, borderRadius: 8, margin: '12px 0', fontSize: 14 }}>
            {message}
          </div>
        )}

        
        {job && job.status === 'cancelled' && (
          <div
            className="card"
            style={{
              padding: 14,
              marginBottom: 14,
              border: '1px solid #fecaca',
              background: '#fef2f2',
            }}
          >
            <strong style={{ color: '#991b1b' }}>This delivery was cancelled</strong>
            {job.cancelInfo?.reasonLabel ? (
              <p style={{ fontSize: 13, margin: '6px 0 0' }}>Reason: {job.cancelInfo.reasonLabel}</p>
            ) : null}
            {job.cancelInfo?.note ? (
              <p style={{ fontSize: 13, margin: '4px 0 0', color: 'var(--gray-600)' }}>{job.cancelInfo.note}</p>
            ) : null}
            {Number(job.cancelInfo?.customerCreditIssued) > 0 ? (
              <p style={{ fontSize: 13, margin: '6px 0 0' }}>
                Wallet credit issued: ₦{Number(job.cancelInfo.customerCreditIssued).toLocaleString()}
                {Number(job.cancelInfo?.vatRetained) > 0
                  ? ` (VAT retained ₦${Number(job.cancelInfo.vatRetained).toLocaleString()})`
                  : ''}
              </p>
            ) : null}
            {Number(job.cancelInfo?.riderFineIssued) > 0 ? (
              <p style={{ fontSize: 13, margin: '4px 0 0' }}>
                Rider compensation: ₦{Number(job.cancelInfo.riderFineIssued).toLocaleString()}
              </p>
            ) : null}
          </div>
        )}

        {job && (job.status === 'disputed' || job.isFrozen) && !['admin', 'manager'].includes(user?.role) && (
          <div
            className="card"
            style={{
              padding: 14,
              marginBottom: 14,
              border: '1px solid #fde68a',
              background: '#fffbeb',
            }}
          >
            <strong style={{ color: '#92400e' }}>Under review</strong>
            <p style={{ fontSize: 13, margin: '6px 0 0', color: 'var(--gray-700)' }}>
              This delivery is being reviewed. You will be notified when there is an update.
            </p>
          </div>
        )}

{hasRemaining && (
          <div
            style={{
              position: 'relative',
              zIndex: 50,
              marginTop: 16,
              marginBottom: 16,
              background: '#fff7ed',
              border: '2px solid #f59e0b',
              borderRadius: 12,
              padding: 20,
              boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
            }}
          >
            <h2 style={{ fontSize: 17, margin: '0 0 8px', color: '#9a3412' }}>
              {isCustomerUser ? 'Remaining payment required' : 'Waiting for remaining payment'}
            </h2>
            <p style={{ fontSize: 14, margin: '0 0 12px', color: '#7c2d12' }}>
              Agreed price ₦{(job.agreedPrice || 0).toLocaleString()} · Already paid ₦{(job.amountPaid || 0).toLocaleString()}
              {job.remainingVatAmount ? ` · Extra VAT ₦${Number(job.remainingVatAmount).toLocaleString()}` : ''}
            </p>
            <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 8, color: '#9a3412' }}>
              Remaining: ₦{remainingBal.toLocaleString()}
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
              Time left: {mm}:{ss}
            </div>

            {isCustomerUser && (
              <>
                <div style={{ background: '#fff', borderRadius: 8, padding: 12, marginBottom: 12, border: '1px solid #fed7aa' }}>
                  <div style={{ fontSize: 12, color: '#78716c' }}>Bank</div>
                  <div style={{ fontWeight: 700 }}>{bankDetails.bankName || '—'}</div>
                  <div style={{ fontSize: 12, color: '#78716c', marginTop: 6 }}>Account name</div>
                  <div style={{ fontWeight: 700 }}>{bankDetails.accountName || '—'}</div>
                  <div style={{ fontSize: 12, color: '#78716c', marginTop: 6 }}>Account number</div>
                  <div style={{ fontWeight: 800, letterSpacing: 1 }}>{bankDetails.accountNumber || '—'}</div>
                </div>
                
            {isCustomerUser && job.remainingPaymentRiderDeclined && (
              <p style={{ fontSize: 13, color: '#92400e', marginBottom: 12, fontWeight: 600 }}>
                The rider stepped away. Pay the remaining balance below. This job reopens for other riders only after the system approves this payment (or cancels the delivery).
              </p>
            )}
{!job.remainingPaymentSubmitted ? (
                  <>
                    <input
                      placeholder="Payment reference (optional)"
                      value={remainingRef}
                      onChange={(e) => setRemainingRef(e.target.value)}
                      style={{ width: '100%', padding: 10, marginBottom: 10, borderRadius: 8, border: '1px solid #e7e5e4' }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={remainingBusy}
                      onClick={submitRemaining}
                      style={{ width: '100%' }}
                    >
                      {remainingBusy ? 'Submitting…' : 'I have paid the remaining balance'}
                    </button>
                  </>
                ) : (
                  <p style={{ fontSize: 14, color: '#166534', fontWeight: 600 }}>
                    Payment submitted — waiting for admin approval.
                  </p>
                )}
              </>
            )}

            {user?.role === 'rider' && (
              <>
                <p style={{ fontSize: 14, marginBottom: 12 }}>
                  {job.remainingPaymentSubmitted
                    ? 'Customer submitted the remaining payment. Waiting for admin confirmation. Do not start the delivery yet.'
                    : 'Customer must pay the remaining balance. Delivery is paused until the system approves.'}
                </p>
                {canDecline && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={remainingBusy}
                    onClick={declineRemaining}
                    style={{ width: '100%', borderColor: '#b91c1c', color: '#b91c1c' }}
                  >
                    Decline delivery
                  </button>
                )}
              </>
            )}
          </div>
        )}

        <div className="card" style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h1 style={{ fontSize: 18, margin: 0 }}>{job.jobId}</h1>
            <span className="badge badge-info">{String(job.status).replace(/_/g, ' ')}</span>
          </div>

          {/* Map when any pin has coordinates (map stops and/or primary map legs). Text-only stops simply have no pin. */}
          {(
            job.locationMode === 'map' ||
            (job.pickup?.coordinates?.lat && job.dropoff?.coordinates?.lat) ||
            (Array.isArray(job.stops) &&
              job.stops.some(
                (st) => st?.coordinates?.lat != null && st?.coordinates?.lng != null
              ))
          ) && (
            <div style={{ marginTop: 16, position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>
                  Live map
                  {job.mapDistanceKm != null ? ` · route ${job.mapDistanceKm} km` : ''}
                  {liveMeta?.remainingKm != null
                    ? ` · remaining ~${liveMeta.remainingKm} km`
                    : job.displayDurationSec != null
                      ? ` · ~${Math.round(job.displayDurationSec / 60)} min`
                      : ''}
                  {liveMeta?.displayRemainingSec != null
                    ? ` · ~${Math.max(1, Math.round(liveMeta.displayRemainingSec / 60))} min left`
                    : ''}
                  {liveMeta?.leg === 'to_pickup' ? ' (to pickup)' : liveMeta?.leg === 'to_dropoff' ? ' (to drop-off)' : ''}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => setMapFullscreen(true)}
                >
                  Fullscreen
                </button>
              </div>
              <DeliveryMap
                pickup={job.pickup?.coordinates}
                dropoff={job.dropoff?.coordinates}
                stops={Array.isArray(job.stops) ? job.stops : []}
                routeGeometry={job.routeGeometry || null}
                activeLegGeometry={activeLegGeometry || job.activeLegGeometry || null}
                riderLocation={liveLoc || job.riderLastLocation}
                riderMarkerUrl={mapMeta.riderMarkerUrl}
                tileUrl={mapMeta.tileUrl}
                height={260}
              />
            </div>
          )}
          {job.locationMode !== 'map' &&
            !(job.pickup?.coordinates?.lat && job.dropoff?.coordinates?.lat) &&
            !(
              Array.isArray(job.stops) &&
              job.stops.some((st) => st?.coordinates?.lat != null && st?.coordinates?.lng != null)
            ) && (
            <p style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 12 }}>
              Map not available for this delivery (text / landmark mode). Tracking uses status, photos and WhatsApp.
            </p>
          )}


          {/* Status progress — labeled circles with check marks */}
          <div style={{ marginTop: 20, overflowX: 'auto', paddingBottom: 4 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', minWidth: statusSteps.length * 72 }}>
              {statusSteps.map((s, i) => {
                const done = currentIdx > i;
                const active = currentIdx === i;
                const labels = {
                  pending_payment_approval: 'Payment',
                  pending_offers: 'Offers',
                  accepted: 'Accepted',
                  live: 'Live',
                  picked: 'Picked',
                  pending_clearance: 'Delivered',
                  completed: 'Done',
                };
                const label = labels[s] || String(s).replace(/_/g, ' ');
                return (
                  <div key={s} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', minWidth: 64 }}>
                    {i < statusSteps.length - 1 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 14,
                          left: '50%',
                          width: '100%',
                          height: 3,
                          background: currentIdx > i ? 'var(--primary)' : 'var(--gray-200)',
                          zIndex: 0,
                        }}
                      />
                    )}
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: done || active ? 'var(--primary)' : '#fff',
                        border: `2px solid ${done || active ? 'var(--primary)' : 'var(--gray-300)'}`,
                        color: done || active ? '#fff' : 'var(--gray-400)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: done ? 14 : 11,
                        fontWeight: 700,
                        zIndex: 1,
                        boxShadow: active ? '0 0 0 4px rgba(15, 118, 110, 0.2)' : 'none',
                      }}
                      title={String(s).replace(/_/g, ' ')}
                    >
                      {done ? '✓' : i + 1}
                    </div>
                    <div
                      style={{
                        marginTop: 8,
                        fontSize: 10,
                        fontWeight: active ? 700 : 500,
                        color: done || active ? 'var(--primary)' : 'var(--gray-500)',
                        textAlign: 'center',
                        lineHeight: 1.2,
                        maxWidth: 72,
                      }}
                    >
                      {label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ marginTop: 16, fontSize: 14 }}>
            <div style={{ marginBottom: 8 }}>
              <strong>Pickup:</strong> {job.pickup?.description}
            </div>
            <div style={{ marginBottom: 8 }}>
              <strong>Drop-off:</strong> {job.dropoff?.description}
            </div>
            {(job.isMultiStop || job.batchScoped) && Array.isArray(job.stops) && job.stops.length > 0 && (
              <div style={{ marginTop: 12, padding: 12, background: 'var(--gray-50)', borderRadius: 8 }}>
                <strong style={{ fontSize: 13 }}>
                  {job.batchScoped ? 'Batch stops · suggested order' : 'Stops · suggested order'}
                </strong>
                <ol style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                  {job.stops
                    .slice()
                    .sort((a, b) => (a.sequence || 0) - (b.sequence || 0))
                    .map((st, i) => (
                      <li key={i} style={{ marginBottom: 6, fontSize: 13, opacity: (st.status || 'pending') === 'completed' ? 0.6 : 1 }}>
                        <span style={{ textTransform: 'capitalize' }}>{st.type || 'stop'}</span>
                        {st.sequence != null ? ` #${st.sequence}` : ''}: {st.description || '—'}
                        {(st.status || 'pending') === 'completed' ? ' · Done' : ''}
                      </li>
                    ))}
                </ol>
              </div>
            )}
            {isRider && (job.batchScoped || job.bundleId) && (
              <div
                style={{
                  marginTop: 12,
                  padding: 12,
                  borderRadius: 10,
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                }}
              >
                <div style={{ fontSize: 12, color: 'var(--gray-600)', marginBottom: 6 }}>
                  Grouped trip {job.tripId ? `· ${job.tripId}` : ''} ·{' '}
                  {job.tripStopCount || (job.stops || []).length} stops
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4 }}>
                  <span>Trip total (customers)</span>
                  <strong>
                    ₦
                    {Number(
                      job.tripTotalCollected != null && job.tripTotalCollected > 0
                        ? job.tripTotalCollected
                        : job.finalGroupedPrice || job.agreedPrice || job.suggestedPrice || 0
                    ).toLocaleString()}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 800 }}>
                  <span>Your trip earning</span>
                  <span style={{ color: 'var(--primary)' }}>
                    ₦
                    {Number(
                      job.tripRiderEarning != null && job.tripRiderEarning > 0
                        ? job.tripRiderEarning
                        : job.riderEarning || 0
                    ).toLocaleString()}
                  </span>
                </div>
                {Number(job.tripCashToCollect) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 6 }}>
                    <span>Cash to collect</span>
                    <strong>₦{Number(job.tripCashToCollect).toLocaleString()}</strong>
                  </div>
                )}
              </div>
            )}
                        {/* Rider on grouped trip: money is only the green trip summary above — hide conflicting single-leg card */}
            {!(isRider && (job.batchScoped || job.bundleId)) && (
            job.merchantSelfBooking ? (
              <div
                style={{
                  marginTop: 4,
                  padding: 12,
                  borderRadius: 10,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div style={{ fontSize: 12, color: 'var(--gray-500)', marginBottom: 6 }}>
                  {job.paymentMethod === 'bank_transfer' ? 'Bank transfer' : 'Cash on delivery'}
                  {' · Merchant own-goods'}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4 }}>
                  <span>Commission</span>
                  <strong>
                    ₦{(Number(job.commissionAmount) || 0).toLocaleString()}
                  </strong>
                </div>
                {Number(job.vatAmount) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4 }}>
                    <span>VAT ({job.vatPercentUsed || 0}%)</span>
                    <strong>₦{Number(job.vatAmount).toLocaleString()}</strong>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 15,
                    fontWeight: 800,
                    marginTop: 6,
                    paddingTop: 8,
                    borderTop: '1px solid #e2e8f0',
                  }}
                >
                  <span>Total to pay</span>
                  <span style={{ color: 'var(--primary)' }}>
                    ₦{(
                      Number(job.platformTake) ||
                      Number(job.totalPayable) ||
                      Number(job.amountPaid) ||
                      (Number(job.commissionAmount) || 0) + (Number(job.vatAmount) || 0) ||
                      0
                    ).toLocaleString()}
                  </span>
                </div>
              </div>
            ) : (
              <div
                style={{
                  marginTop: 4,
                  padding: 12,
                  borderRadius: 10,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div style={{ fontSize: 12, color: 'var(--gray-500)', marginBottom: 6 }}>
                  {job.paymentMethod === 'bank_transfer' ? 'Bank transfer' : 'Cash on delivery'}

            {job.matchSource === 'enroute' && (
              <div
                style={{
                  marginBottom: 12,
                  padding: '10px 12px',
                  background: 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  borderRadius: 8,
                  fontSize: 13,
                }}
              >
                Matched <strong>en-route</strong>
                {job.enrouteDiscountPercentApplied != null
                  ? ` · ${job.enrouteDiscountPercentApplied}% discount applied`
                  : ''}
                {job.originalSoloPrice != null && job.finalGroupedPrice != null
                  ? ` · ₦${Number(job.originalSoloPrice).toLocaleString()} → ₦${Number(job.finalGroupedPrice).toLocaleString()}`
                  : ''}
              </div>
            )}

                  {job.finalGroupedPrice != null || job.poolStatus === 'grouped' || job.bundleId
                    ? ' · Grouped price'
                    : job.agreedPrice
                      ? ' · Agreed'
                      : ' · Listed'}
                </div>
                {(() => {
                  const original = Number(job.originalSoloPrice) || 0;
                  const grouped =
                    Number(job.finalGroupedPrice) ||
                    Number(job.agreedPrice) ||
                    Number(job.suggestedPrice) ||
                    0;
                  const isGrouped =
                    job.finalGroupedPrice != null ||
                    job.poolStatus === 'grouped' ||
                    !!job.bundleId;
                  const price = isGrouped
                    ? grouped
                    : Number(job.agreedPrice) || Number(job.suggestedPrice) || 0;
                  const vat = Number(job.vatAmount) || 0;
                  const gross = price + vat;
                  let paid = Number(job.amountPaid) || 0;
                  const isBank = job.paymentMethod === 'bank_transfer';
                  // Legacy/bad data: approval stored service only (paid === price) while VAT was charged.
                  // After payment approval, treat as fully paid for bank jobs still showing VAT as balance.
                  const postApproval = [
                    'pending_offers',
                    'accepted',
                    'live',
                    'picked',
                    'delivered',
                    'pending_clearance',
                    'completed',
                  ].includes(String(job.status));
                  if (
                    isBank &&
                    postApproval &&
                    vat > 0 &&
                    paid > 0 &&
                    paid < gross &&
                    Math.round(paid) === Math.round(price)
                  ) {
                    paid = gross;
                  }
                  // COD: full gross is due on delivery (unless credits already in amountPaid)
                  const totalPay = isBank
                    ? Math.max(0, gross - paid)
                    : Math.max(0, gross - paid);
                  return (
                    <>
                      {isGrouped && original > 0 && original !== price && (
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 13,
                            marginBottom: 4,
                            color: 'var(--gray-500)',
                          }}
                        >
                          <span>Before discount</span>
                          <span>₦{original.toLocaleString()}</span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4 }}>
                        <span>{isGrouped ? 'Grouped amount' : 'Amount'}</span>
                        <strong>₦{price.toLocaleString()}</strong>
                      </div>
                      {vat > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4 }}>
                          <span>VAT ({job.vatPercentUsed || 0}%)</span>
                          <strong>₦{vat.toLocaleString()}</strong>
                        </div>
                      )}
                      {job.paymentMethod === 'bank_transfer' && paid > 0 && (
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 13,
                            marginBottom: 4,
                            color: 'var(--gray-500)',
                          }}
                        >
                          <span>Already paid</span>
                          <span>₦{paid.toLocaleString()}</span>
                        </div>
                      )}
                      {isGrouped &&
                        Number(job.creditIssued) > 0 &&
                        job.paymentMethod === 'bank_transfer' && (
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 13,
                              marginBottom: 4,
                              color: 'var(--gray-600)',
                            }}
                          >
                            <span>Wallet credit</span>
                            <span>₦{Number(job.creditIssued).toLocaleString()}</span>
                          </div>
                        )}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 15,
                          fontWeight: 800,
                          marginTop: 6,
                          paddingTop: 8,
                          borderTop: '1px solid #e2e8f0',
                        }}
                      >
                        <span>{job.paymentMethod === 'cash' ? 'Pay on delivery' : 'Total to pay'}</span>
                        <span style={{ color: 'var(--primary)' }}>₦{totalPay.toLocaleString()}</span>
                      </div>
                    </>
                  );
                })()}
              </div>
            )
            )}
            {job.rider && (
              <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
                {avatar(job.rider)}
                <span>
                  Rider:{' '}
                  <Link to={`/riders/${job.rider._id || job.rider}?jobId=${job._id}`} style={{ fontWeight: 700, color: 'var(--primary)' }}>
                    {job.rider.name}
                  </Link>
                </span>
              </div>
            )}
          </div>
        </div>

                <JobMediaGallery
                  job={job}
                  jobs={
                    isRider && Array.isArray(job.batchMediaJobs) && job.batchMediaJobs.length > 0
                      ? job.batchMediaJobs
                      : undefined
                  }
                  title={
                    isRider && Array.isArray(job.batchMediaJobs) && job.batchMediaJobs.length > 1
                      ? 'All media (grouped trip)'
                      : 'All media'
                  }
                />

        {/* Step 9 – Save Money pool waiting (customer only; mode-aware messages) */}
        {isCustomer && job.poolStatus === 'waiting' && (
          <div className="card" style={{ padding: 16, marginTop: 12, marginBottom: 12, background: '#f0fdf4', border: '1px solid #86efac' }}>
            {saveMoneyMode === 'user_choice' ? (
              <>
                <strong>Looking for neighbours on the same route…</strong>
                {job.poolExpiresAt ? <PoolCountdown expiresAt={job.poolExpiresAt} /> : null}
                <p style={{ fontSize: 13, color: 'var(--gray-600)', margin: '8px 0 0' }}>
                  You paid the normal price. If a shared route is found, credit may be applied.
                </p>
              </>
            ) : (
              <>
                <strong>Waiting for rider…</strong>
                <p style={{ fontSize: 13, color: 'var(--gray-600)', margin: '8px 0 0' }}>
                  Your delivery is being assigned. No action needed.
                </p>
              </>
            )}
          </div>
        )}

        {/* NOW-15 customer offers – hidden while still in Save Money pool */}
        
        {isCustomerUser &&
          (
            (
              !job.rider &&
              ['pending_offers', 'pending_payment_approval'].includes(job.status)
            ) ||
            (
              job.rider &&
              ['accepted', 'live'].includes(job.status) &&
              job.paymentMethod === 'bank_transfer'
            )
          ) && (
            <div className="card" style={{ padding: 14, marginBottom: 14 }}>
              <strong style={{ fontSize: 14 }}>Cancel delivery</strong>
              <p style={{ fontSize: 13, color: 'var(--gray-600)', margin: '6px 0 10px' }}>
                {!job.rider
                  ? 'Available before a rider accepts. Bank transfers return as wallet credit (not cash). COD cancels with nothing to refund.'
                  : 'A rider is already on this job. Cancelling credits your wallet minus an admin-set rider compensation fine. COD cannot be cancelled after accept.'}
              </p>
              {!cancelOpen ? (
                <button type="button" className="btn btn-secondary" onClick={openCancelPanel}>
                  Cancel delivery
                </button>
              ) : (
                <div>
                  <div className="form-group">
                    <label>Reason</label>
                    <select
                      value={cancelReasonId}
                      onChange={(e) => setCancelReasonId(e.target.value)}
                    >
                      {(cancelReasons || []).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Note (optional)</label>
                    <textarea
                      rows={2}
                      value={cancelNote}
                      onChange={(e) => setCancelNote(e.target.value)}
                      placeholder="Optional details"
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={cancelBusy}
                      onClick={handleCancelJob}
                    >
                      {cancelBusy ? 'Cancelling…' : 'Confirm cancel'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={cancelBusy}
                      onClick={() => setCancelOpen(false)}
                    >
                      Back
                    </button>
                  </div>
                </div>
              )}
              {cancelMsg ? (
                <p style={{ fontSize: 13, marginTop: 8, color: 'var(--gray-700)' }}>{cancelMsg}</p>
              ) : null}
            </div>
          )}

        {job &&
          user &&
          ['delivered', 'pending_clearance', 'completed', 'disputed'].includes(job.status) &&
          (isCustomerUser ||
            (user.role === 'rider' && job.rider && String(job.rider._id || job.rider) === String(user._id)) ||
            user.role === 'merchant') &&
          (!job.disputeWindowEndsAt || new Date(job.disputeWindowEndsAt).getTime() > Date.now()) &&
          !(job.disputeReports || []).some(
            (r) =>
              String(r.reporter?._id || r.reporter) === String(user._id) &&
              ['open', 'under_review'].includes(r.status || 'open')
          ) && (
            <div className="card" style={{ padding: 14, marginBottom: 14 }}>
              <strong style={{ fontSize: 14 }}>Report delivery</strong>
              <p style={{ fontSize: 13, color: 'var(--gray-600)', margin: '6px 0 10px' }}>
                Available for a limited time after delivery
                {job.disputeWindowEndsAt
                  ? ` (until ${new Date(job.disputeWindowEndsAt).toLocaleString()})`
                  : ''}
                . This opens a case for support — it is not a cancel.
              </p>
              {!reportOpen ? (
                <button type="button" className="btn btn-secondary" onClick={openReportPanel}>
                  Report delivery
                </button>
              ) : (
                <div>
                  <div className="form-group">
                    <label>Reason</label>
                    <select
                      value={reportReasonId}
                      onChange={(e) => setReportReasonId(e.target.value)}
                    >
                      {(disputeReasons || []).map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Details (optional)</label>
                    <textarea
                      rows={3}
                      value={reportNote}
                      onChange={(e) => setReportNote(e.target.value)}
                      placeholder="Describe what went wrong"
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={reportBusy}
                      onClick={handleReportJob}
                    >
                      {reportBusy ? 'Submitting…' : 'Submit report'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={reportBusy}
                      onClick={() => setReportOpen(false)}
                    >
                      Back
                    </button>
                  </div>
                </div>
              )}
              {reportMsg ? (
                <p style={{ fontSize: 13, marginTop: 8 }}>{reportMsg}</p>
              ) : null}
            </div>
          )}


        {isCustomer && job.status === 'pending_offers' && job.poolStatus !== 'waiting' && (
          <div className="card" style={{ marginTop: 12 }}>
            <h3 style={{ fontSize: 15, marginBottom: 12 }}>Rider offers</h3>
            {(job.offers || []).filter((o) => ['pending', 'countered'].includes(o.status)).length === 0 && (
              <p style={{ fontSize: 13, color: 'var(--gray-500)' }}>Waiting for rider…</p>
            )}
            {(job.offers || [])
              .filter((o) => ['pending', 'countered'].includes(o.status))
              .map((offer) => (
                <div key={offer._id} style={{ padding: '12px 0', borderBottom: '1px solid var(--gray-100)' }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                    {avatar(offer.rider)}
                    <div>
                      <strong>{offer.rider?.name || 'Rider'}</strong>
                      <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                        Trust {offer.rider?.trustScore ?? '—'}
                      </div>
                    </div>
                    <div style={{ marginLeft: 'auto', fontWeight: 800, color: 'var(--primary)' }}>
                      ₦{(offer.status === 'countered' ? offer.counterAmount || offer.amount : offer.amount)?.toLocaleString()}
                    </div>
                  </div>
                  {offer.message && <p style={{ fontSize: 13, color: 'var(--gray-600)' }}>{offer.message}</p>}
                  {offer.status === 'countered' && (
                    <p style={{ fontSize: 12, color: '#b45309' }}>
                      Your counter ₦{(offer.counterAmount || 0).toLocaleString()} — waiting on rider
                    </p>
                  )}
                  {offer.status === 'pending' && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8, alignItems: 'center' }}>
                      <button
                        className="btn btn-primary"
                        style={{ padding: '8px 14px', fontSize: 13 }}
                        onClick={() => acceptOffer(offer._id)}
                        disabled={actionLoading}
                      >
                        Accept
                      </button>
                      <input
                        type="number"
                        placeholder="Counter ₦"
                        value={counterDraft[offer._id] || ''}
                        onChange={(e) => setCounterDraft((d) => ({ ...d, [offer._id]: e.target.value }))}
                        style={{ width: 110, padding: 8, borderRadius: 8, border: '1px solid var(--gray-200)' }}
                      />
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '8px 14px', fontSize: 13 }}
                        onClick={() => sendCounter(offer._id)}
                        disabled={actionLoading}
                      >
                        Counter
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        )}

        {/* NOW-15 rider: respond to counter on this job */}
        {user?.role === 'rider' && job.status === 'pending_offers' && (
          <div className="card" style={{ marginTop: 12 }}>
            <h3 style={{ fontSize: 15, marginBottom: 12 }}>Your offers on this job</h3>
            {(job.offers || [])
              .filter((o) => {
                const rid = String(o.rider?._id || o.rider || '');
                const uid = String(user?._id || user?.id || '');
                // Backend may already return only this rider's offers (bargaining payload)
                if (!rid || rid === 'undefined') return true;
                return rid === uid;
              })
              .map((offer) => (
                <div key={offer._id} style={{ padding: '10px 0', borderBottom: '1px solid var(--gray-100)' }}>
                  <div style={{ fontSize: 14 }}>
                    Your offer: <strong>₦{(offer.amount || 0).toLocaleString()}</strong>
                    <span className="badge badge-info" style={{ marginLeft: 8 }}>{String(offer.status || '').replace(/_/g, ' ')}</span>
                  </div>
                  {(offer.history || []).length > 0 && (
                    <div style={{ marginTop: 8, padding: 8, background: 'var(--gray-50)', borderRadius: 8, fontSize: 12 }}>
                      <strong>Negotiation history</strong>
                      {(offer.history || []).map((h, hi) => (
                        <div key={hi} style={{ marginTop: 4 }}>
                          {h.by === 'customer' ? 'Customer' : 'You'}: ₦{(h.amount || 0).toLocaleString()}
                          {h.message ? ` — ${h.message}` : ''}
                          {h.at ? ` · ${new Date(h.at).toLocaleString()}` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                  {offer.status === 'countered' && (
                    <div style={{ marginTop: 10 }}>
                      <p style={{ fontSize: 13 }}>
                        Customer counter: <strong>₦{(offer.counterAmount || 0).toLocaleString()}</strong>
                        {offer.counterMessage ? ` — ${offer.counterMessage}` : ''}
                      </p>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                        <button className="btn btn-primary" style={{ padding: '8px 12px', fontSize: 12 }} disabled={actionLoading} onClick={() => respondCounter(offer._id, 'accept')}>
                          Accept counter
                        </button>
                        <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} disabled={actionLoading} onClick={() => respondCounter(offer._id, 'decline')}>
                          Decline
                        </button>
                        <input
                          type="number"
                          placeholder="Re-offer ₦"
                          value={riderReoffer[offer._id] || ''}
                          onChange={(e) => setRiderReoffer((d) => ({ ...d, [offer._id]: e.target.value }))}
                          style={{ width: 100, padding: 8, borderRadius: 8, border: '1px solid var(--gray-200)' }}
                        />
                        <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: 12 }} disabled={actionLoading} onClick={() => respondCounter(offer._id, 'counter')}>
                          Counter again
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
          </div>
        )}

        {/* Rider status updates — sequential stops for multi-stop / grouped (simple UI) */}
        {isRider &&
          (['accepted', 'live', 'picked'].includes(job.status) ||
            (Array.isArray(job.stops) &&
              job.stops.some((st) => (st.status || 'pending') !== 'completed') &&
              !['completed', 'cancelled'].includes(job.status))) && (
          <div className="card" style={{ marginTop: 12 }}>
            <h3 style={{ fontSize: 15, marginBottom: 12 }}>
              {job.batchScoped
                ? 'Batch stops'
                : usesSequentialStops
                  ? 'Stops'
                  : 'Update status'}
            </h3>
            {(usesSequentialStops) &&
            Array.isArray(job.stops) &&
            job.stops.length > 0 ? (
              <>
                <p style={{ fontSize: 12, color: 'var(--gray-500)', margin: '0 0 10px' }}>
                  {strictStopSequence
                    ? 'Strict sequence is on: mark only the next suggested stop. Drop-offs still need that parcel’s pickup first.'
                    : 'Next suggested is highlighted. You may mark any unlocked stop. Drop-offs unlock after that parcel’s pickup.'}
                </p>
                <ol style={{ margin: '0 0 12px', paddingLeft: 18, listStyle: 'none' }}>
                  {job.stops
                    .slice()
                    .sort((a, b) => (a.sequence || 0) - (b.sequence || 0))
                    .map((st, i) => {
                      const done = (st.status || 'pending') === 'completed';
                      const ordered = job.stops
                        .slice()
                        .sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
                      const nextPending = ordered.find((x) => (x.status || 'pending') === 'pending');
                      const isNext =
                        nextPending &&
                        (nextPending.sequence === st.sequence ||
                          (String(nextPending.description || '') === String(st.description || '') &&
                            nextPending.type === st.type));
                      const baseEligible = !done && isStopEligibleToMark(job.stops, st);
                      const eligible =
                        baseEligible && (!strictStopSequence || isNext);
                      const blockedDrop =
                        !done && st.type === 'dropoff' && !pickupsDoneForStop(job.stops, st);
                      const blockedStrict =
                        !done &&
                        baseEligible &&
                        strictStopSequence &&
                        !isNext;
                      const num = st.sequence != null ? ` #${st.sequence}` : '';
                      return (
                        <li
                          key={i}
                          style={{
                            marginBottom: 10,
                            fontSize: 13,
                            opacity: done ? 0.55 : 1,
                            fontWeight: isNext ? 700 : 400,
                            color: done ? 'var(--gray-500)' : isNext ? 'var(--primary)' : 'inherit',
                            background: isNext && !done ? 'rgba(16, 185, 129, 0.08)' : 'var(--gray-50)',
                            borderRadius: 10,
                            padding: '10px 12px',
                            border: isNext && !done ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid var(--gray-200)',
                          }}
                        >
                          <div style={{ marginBottom: eligible || blockedDrop ? 8 : 0 }}>
                            <span style={{ textTransform: 'capitalize' }}>{st.type}</span>
                            {num}: {(st.description || '—').slice(0, 72)}
                            {done ? ' · Done' : isNext ? ' · Next suggested' : ''}
                          </div>
                          {showRemoteEntry &&
                            (st.entryJunction || st.ward) &&
                            !done && (
                              <div
                                style={{
                                  fontSize: 12,
                                  fontWeight: 400,
                                  color: 'var(--gray-600)',
                                  marginBottom: 6,
                                }}
                              >
                                {st.entryJunction ? (
                                  <>
                                    Via: {st.entryJunction}
                                    {st.ward ? ` · ${st.ward}` : ''}
                                  </>
                                ) : (
                                  st.ward
                                )}
                              </div>
                            )}
                          {!done && eligible && (
                            <button
                              type="button"
                              className={isNext ? 'btn btn-primary' : 'btn btn-secondary'}
                              style={{ padding: '6px 12px', fontSize: 12 }}
                              disabled={actionLoading || job.status === 'accepted'}
                              title={
                                job.status === 'accepted'
                                  ? 'Start LIVE first'
                                  : isNext
                                    ? 'Next suggested stop'
                                    : 'Eligible — mark when ready'
                              }
                              onClick={() => completeNextStop(st)}
                            >
                              {actionLoading
                                ? '…'
                                : st.type === 'pickup'
                                  ? `Mark pickup${num} done`
                                  : `Mark drop-off${num} done`}
                            </button>
                          )}
                          {!done && blockedDrop && (
                            <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                              Unlock after this parcel’s pickup is marked.
                            </div>
                          )}
                          {!done && blockedStrict && (
                            <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                              Strict sequence: mark the next suggested stop first.
                            </div>
                          )}
                        </li>
                      );
                    })}
                </ol>
                {job.stops.every((st) => (st.status || 'pending') === 'completed') && (
                  <p style={{ fontSize: 13, color: 'var(--gray-600)', margin: '0 0 12px' }}>
                    All stops marked. Waiting for clearance if payment is still pending.
                  </p>
                )}
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 13, fontWeight: 500 }}>Proof photo (optional unless required)</label>
                  <input type="file" accept="image/*" onChange={onProofSelect} style={{ display: 'block', marginTop: 6 }} />
                  {proofPreview && (
                    <img src={proofPreview} alt="preview" style={{ width: 100, height: 100, objectFit: 'cover', borderRadius: 8, marginTop: 8 }} />
                  )}
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {job.status === 'accepted' && (
                    <button className="btn btn-secondary" onClick={() => updateStatus('live')} disabled={actionLoading}>
                      {actionLoading ? '…' : 'Start (LIVE)'}
                    </button>
                  )}
                </div>
              </>
            ) : usesSequentialStops ? (
              <p style={{ fontSize: 13, color: 'var(--gray-500)' }}>No stop list on this job yet.</p>
            ) : (
              <>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 13, fontWeight: 500 }}>Proof photo (required)</label>
                  <input type="file" accept="image/*" onChange={onProofSelect} style={{ display: 'block', marginTop: 6 }} />
                  {proofPreview && (
                    <img src={proofPreview} alt="preview" style={{ width: 100, height: 100, objectFit: 'cover', borderRadius: 8, marginTop: 8 }} />
                  )}
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {job.status === 'accepted' && (
                    <button className="btn btn-primary" onClick={() => updateStatus('live')} disabled={actionLoading}>
                      {actionLoading ? '…' : 'Start (LIVE)'}
                    </button>
                  )}
                  {job.status === 'live' && (
                    <button className="btn btn-primary" onClick={() => updateStatus('picked')} disabled={actionLoading}>
                      {actionLoading ? '…' : 'Mark PICKED'}
                    </button>
                  )}
                  {job.status === 'picked' && (
                    <button className="btn btn-primary" onClick={() => updateStatus('pending_clearance')} disabled={actionLoading}>
                      {actionLoading ? '…' : 'Mark DELIVERED'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* NOW-18 lightbox */}
      
      {mapFullscreen &&
        job &&
        (job.locationMode === 'map' ||
          (job.pickup?.coordinates?.lat && job.dropoff?.coordinates?.lat) ||
          (Array.isArray(job.stops) &&
            job.stops.some((st) => st?.coordinates?.lat != null && st?.coordinates?.lng != null))) && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 10000, background: '#000' }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ position: 'absolute', top: 12, right: 12, zIndex: 10001 }}
            onClick={() => setMapFullscreen(false)}
          >
            Close map
          </button>
          <DeliveryMap
            pickup={job.pickup?.coordinates}
            dropoff={job.dropoff?.coordinates}
            stops={Array.isArray(job.stops) ? job.stops : []}
            routeGeometry={job.routeGeometry || null}
            activeLegGeometry={activeLegGeometry || job.activeLegGeometry || null}
            riderLocation={liveLoc || job.riderLastLocation}
            riderMarkerUrl={mapMeta.riderMarkerUrl}
            tileUrl={mapMeta.tileUrl}
            height="100vh"
          />
        </div>
      )}

      {lightbox && (
        <div
          role="dialog"
          onClick={() => setLightbox(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              background: '#fff',
              border: 'none',
              borderRadius: 8,
              padding: '8px 14px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Close
          </button>
          <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: '95vw', maxHeight: '90vh' }}>
            {lightbox.type === 'video' ? (
              <video src={lightbox.url} controls autoPlay style={{ maxWidth: '95vw', maxHeight: '85vh', borderRadius: 8 }} />
            ) : (
              <img src={lightbox.url} alt="" style={{ maxWidth: '95vw', maxHeight: '85vh', borderRadius: 8, objectFit: 'contain' }} />
            )}
          </div>
        </div>
      )}
    </div>
  );
};


function PoolCountdown({ expiresAt }) {
  const [left, setLeft] = useState(() => {
    const ms = new Date(expiresAt).getTime() - Date.now();
    return ms > 0 ? ms : 0;
  });
  useEffect(() => {
    const t = setInterval(() => {
      const ms = new Date(expiresAt).getTime() - Date.now();
      setLeft(ms > 0 ? ms : 0);
    }, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  const totalSec = Math.floor(left / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return (
    <p style={{ fontSize: 22, fontWeight: 800, margin: '10px 0 0', letterSpacing: 2 }}>
      Time left {mm}:{ss}
    </p>
  );
}

export default TrackDelivery;
