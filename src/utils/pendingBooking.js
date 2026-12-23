const KEY = 'zumadash_pending_booking';

let createInflight = null;

export function savePendingBooking(payload) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...payload, savedAt: Date.now() }));
  } catch (e) {
    console.error('savePendingBooking failed', e);
  }
}

export function getPendingBooking() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    if (data.savedAt && Date.now() - Number(data.savedAt) > 7 * 24 * 60 * 60 * 1000) {
      clearPendingBooking();
      return null;
    }
    return data;
  } catch (_) {
    return null;
  }
}

export function clearPendingBooking() {
  try {
    localStorage.removeItem(KEY);
  } catch (_) {}
}

export function peekPendingBooking() {
  return getPendingBooking();
}

export async function reportGuestBookingHold(api, _user) {
  const pending = getPendingBooking();
  if (!pending) return null;
  const tok = localStorage.getItem('zumadash_token');
  if (tok) api.defaults.headers.common['Authorization'] = `Bearer ${tok}`;
  const res = await api.post('/api/jobs/guest-booking-hold', {
    payload: pending,
    paymentReference: pending.paymentReference || '',
    suggestedPrice: pending.suggestedPrice,
    paymentMethod: pending.paymentMethod,
    pickupDescription: pending.pickupDescription,
    dropoffDescription: pending.dropoffDescription,
  });
  // Keep pending in localStorage for support recovery (do not clear)
  return res.data;
}

/**
 * Turn guest localStorage booking into a real job (once).
 * Includes multi-stop extraStops so track page shows all paid stops.
 */
export async function createJobFromPending(api, user, ensureCloudinaryUrl) {
  if (createInflight) return createInflight;

  createInflight = (async () => {
    const pending = getPendingBooking();
    if (!pending) {
      console.warn('[pendingBooking] nothing in localStorage');
      return null;
    }

    const role = (user && user.role) || 'customer';
    // Riders cannot complete guest bookings; customers and merchants can
    if (role === 'rider') {
      const err = new Error(
        'Rider accounts cannot complete a guest booking. Use a customer or merchant account.'
      );
      err.code = 'ROLE_NOT_CUSTOMER';
      throw err;
    }
    if (role !== 'customer' && role !== 'merchant') {
      const err = new Error('Only customer or merchant accounts can complete a guest booking');
      err.code = 'ROLE_NOT_CUSTOMER';
      throw err;
    }

    const tok = localStorage.getItem('zumadash_token');
    if (tok) api.defaults.headers.common['Authorization'] = `Bearer ${tok}`;

    const ensureUrl = async (val) => {
      if (!val || typeof val !== 'string') return null;
      const v = val.trim();
      if (!v) return null;
      if (v.startsWith('http://') || v.startsWith('https://')) return v;
      if (typeof ensureCloudinaryUrl === 'function' && (v.startsWith('data:') || v.startsWith('blob:'))) {
        try {
          return await ensureCloudinaryUrl(v);
        } catch (e) {
          console.warn('[pendingBooking] media upload failed', e?.message || e);
          return null;
        }
      }
      return v.startsWith('data:') || v.startsWith('blob:') ? null : v;
    };

    const pickupDesc = String(
      pending.pickupDescription || pending.pickup?.description || ''
    ).trim();
    const dropDesc = String(
      pending.dropoffDescription || pending.dropoff?.description || ''
    ).trim();
    if (!pickupDesc || !dropDesc) {
      throw new Error('Pending booking is missing pickup or drop-off address');
    }

    let pickupPhotos = Array.isArray(pending.pickupPhotos) ? [...pending.pickupPhotos] : [];
    let dropoffPhotos = Array.isArray(pending.dropoffPhotos) ? [...pending.dropoffPhotos] : [];
    pickupPhotos = (
      await Promise.all(pickupPhotos.map((p) => ensureUrl(p)))
    ).filter(Boolean);
    dropoffPhotos = (
      await Promise.all(dropoffPhotos.map((p) => ensureUrl(p)))
    ).filter(Boolean);

    const bookingVoiceNote = await ensureUrl(pending.bookingVoiceNote);
    const bookingVideo = await ensureUrl(pending.bookingVideo);

    let paymentMethod = pending.paymentMethod === 'cash' ? 'cash' : 'bank_transfer';
    // Guest bank path: if they chose cash but KYC unknown, pending may already force bank_transfer
    if (paymentMethod === 'cash' && user?.kycStatus && user.kycStatus !== 'approved') {
      paymentMethod = 'bank_transfer';
    }

    const isMap = pending.locationMode === 'map';
    const rawExtras = Array.isArray(pending.extraStops) ? pending.extraStops : [];
    const extraStops = [];
    for (const s of rawExtras) {
      if (!s || !s.type) continue;
      const description = String(s.description || '').trim();
      if (!description) continue;
      const photosRaw = Array.isArray(s.photos) ? s.photos : [];
      const photos = (await Promise.all(photosRaw.map((p) => ensureUrl(p)))).filter(Boolean);
      const voiceNote = await ensureUrl(s.voiceNote);
      extraStops.push({
        type: s.type === 'pickup' ? 'pickup' : 'dropoff',
        description,
        coordinates: s.coordinates || undefined,
        zone: s.zone || undefined,
        contactName: s.contactName || pending.contactName || user?.name || '',
        contactPhone: s.contactPhone || pending.contactPhone || user?.phone || '',
        photos,
        voiceNote: voiceNote || undefined,
        isMapMode:
          !!s.isMapMode ||
          !!(s.coordinates && s.coordinates.lat != null && s.coordinates.lng != null),
      });
    }
    const isMultiStop =
      pending.isMultiStop === true ||
      pending.isMultiStop === 'true' ||
      extraStops.length > 0;

    const payload = {
      pickup: {
        description: pickupDesc,
        coordinates: pending.pickupCoordinates || pending.pickup?.coordinates || undefined,
        contactName: pending.contactName || user?.name || '',
        contactPhone: pending.contactPhone || user?.phone || '',
        photos: pickupPhotos,
      },
      dropoff: {
        description: dropDesc,
        coordinates: pending.dropoffCoordinates || pending.dropoff?.coordinates || undefined,
        contactName: pending.contactName || user?.name || '',
        contactPhone: pending.contactPhone || user?.phone || '',
        photos: dropoffPhotos,
      },
      packageSize: pending.packageSize || 'medium',
      packageDescription: pending.packageDescription || '',
      suggestedPrice: Math.max(1, Number(pending.suggestedPrice) || 1500),
      soloBasePrice:
        pending.soloBasePrice != null
          ? Math.max(1, Number(pending.soloBasePrice) || 0)
          : undefined,
      paymentMethod,
      paymentReference: pending.paymentReference || '',
      distanceBand: pending.distanceBand || 'same_zone',
      locationMode: isMap ? 'map' : 'text',
      mapDistanceKm: isMap ? pending.mapDistanceKm : undefined,
      routeGeometry: isMap ? pending.routeGeometry : undefined,
      osrmDurationSec: isMap ? pending.osrmDurationSec : undefined,
      displayDurationSec: isMap ? pending.displayDurationSec : undefined,
      routingProvider: isMap ? pending.routingProvider : undefined,
      bookingVoiceNote: bookingVoiceNote || undefined,
      bookingVideo: bookingVideo || undefined,
      guestBooking: true,
      isMultiStop,
      extraStops: isMultiStop ? extraStops : [],
      // Multi-stop never enters Save Money pool (server also enforces)
      saveMoney: isMultiStop
        ? false
        : pending.saveMoney === true || pending.saveMoney === 'true',
      saveMoneyWaitMinutes: isMultiStop
        ? undefined
        : pending.saveMoneyWaitMinutes != null
          ? Number(pending.saveMoneyWaitMinutes)
          : undefined,
    };

    console.info('[pendingBooking] POST /api/jobs', {
      pickup: payload.pickup.description.slice(0, 40),
      dropoff: payload.dropoff.description.slice(0, 40),
      price: payload.suggestedPrice,
      method: payload.paymentMethod,
      isMultiStop: payload.isMultiStop,
      extraStopCount: (payload.extraStops || []).length,
    });

    let res;
    if (role === 'merchant') {
      // Open-market merchant guest completion uses customer job path with guestBooking flag
      // Merchant self-book API is for logged-in dashboard; guest pending goes to /api/jobs
      res = await api.post('/api/jobs', payload);
    } else {
      res = await api.post('/api/jobs', payload);
    }
    const job = res.data?.job || res.data;
    if (!job || !(job._id || job.id)) {
      throw new Error(res.data?.message || 'Server did not return a job');
    }
    if (!job._id && job.id) job._id = job.id;

    // Only clear after confirmed success
    clearPendingBooking();
    try {
      sessionStorage.removeItem('zumadash_pending_job_lock');
    } catch (_) {}

    return job;
  })();

  try {
    return await createInflight;
  } finally {
    createInflight = null;
  }
}

export default {
  savePendingBooking,
  getPendingBooking,
  clearPendingBooking,
  peekPendingBooking,
  reportGuestBookingHold,
  createJobFromPending,
};
