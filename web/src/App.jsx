import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { retryBooking } from '../../src/reservations/retry-client.js';

const emptyStats = {
  searches: 0,
  databaseQueries: 0,
  cacheHits: 0,
  cacheMisses: 0,
  notificationsQueued: 0,
  notificationsInFlight: 0,
  notificationsAccepted: 0,
  notificationsRejected: 0,
  notificationsCompleted: 0,
  notificationsFailed: 0,
};

function dateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function initialStay() {
  const checkIn = new Date();
  checkIn.setDate(checkIn.getDate() + 1);
  const checkOut = new Date(checkIn);
  checkOut.setDate(checkOut.getDate() + 2);
  return { checkIn: dateInputValue(checkIn), checkOut: dateInputValue(checkOut) };
}

function createIntentKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat('uz-UZ', {
    day: 'numeric', month: 'short', year: 'numeric',
  }).format(date);
}

function dateRangeLabel(stay) {
  if (!stay?.checkIn || !stay?.checkOut) return 'Sanalar tanlanmagan';
  return `${formatDate(stay.checkIn)} — ${formatDate(stay.checkOut)}`;
}

function Icon({ name, size = 18 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const paths = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></>,
    bed: <><path d="M3.5 18.5v-9a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2h7a4 4 0 0 1 4 4v3"/><path d="M3.5 13.5h17M5 18.5h14"/><path d="M9.5 11.5v2"/></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.2 4.2"/></>,
    activity: <><path d="M3 12h4l2.2-6 4 12 2.3-6H21"/></>,
    calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M7.5 3.5v3M16.5 3.5v3M3.5 9.5h17M8 13h.01M12 13h.01M16 13h.01M8 16.5h.01M12 16.5h.01"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    check: <path d="m5 12 4.2 4.2L19 6.5"/>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    bedSmall: <><path d="M3.5 18v-8.2a2 2 0 0 1 2-2h2.2a2 2 0 0 1 2 2v1.7h6.5a4.3 4.3 0 0 1 4.3 4.3V18"/><path d="M3.5 13.5h17M5 18h14"/></>,
    moon: <path d="M20.5 14A8.5 8.5 0 0 1 10 3.5 8.5 8.5 0 1 0 20.5 14Z"/>,
    users: <><path d="M16.5 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H7a3.4 3.4 0 0 0-3.5 3.4V20"/><circle cx="10" cy="7.5" r="3.5"/><path d="M20.5 20v-1.6a3.4 3.4 0 0 0-2.7-3.3M16 4.2a3.5 3.5 0 0 1 0 6.6"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-2.5 7-2.5 9h17C20.5 15 18 15 18 8ZM10 21h4"/></>,
    shield: <><path d="M12 3 20 6v5.2c0 5.2-3.5 8.2-8 9.8-4.5-1.6-8-4.6-8-9.8V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></>,
    refresh: <><path d="M20 11a8 8 0 0 0-14.8-4L3 10"/><path d="M3 4v6h6M4 13a8 8 0 0 0 14.8 4L21 14"/><path d="M21 20v-6h-6"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3.5"/><path d="M12 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/></>,
  };
  return <svg {...common}>{paths[name] || paths.grid}</svg>;
}

function Metric({ label, value, note, icon, tone = 'neutral' }) {
  return (
    <article className="metric-card">
      <div className={`metric-icon tone-${tone}`}><Icon name={icon} size={19} /></div>
      <div className="metric-copy"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
    </article>
  );
}

function RoomCard({ room, stay, onBook }) {
  const isDeluxe = room.type === 'deluxe';
  return (
    <article className={`room-card ${isDeluxe ? 'room-deluxe' : ''}`}>
      <div className="room-art" aria-hidden="true">
        <div className="room-art-window" />
        <div className="room-art-lamp" />
        <div className="room-art-bed"><span /><i /></div>
        <div className="room-art-side" />
      </div>
      <div className="room-card-content">
        <div className="room-card-heading">
          <div><span className="eyebrow">XONA {room.room}</span><h3>{isDeluxe ? 'Deluxe xona' : 'Standard xona'}</h3></div>
          <span className="availability-pill"><span /> Bo‘sh</span>
        </div>
        <p className="room-meta"><Icon name="bedSmall" size={16} /> Tanlangan sanalar bo‘yicha mavjud</p>
        <div className="room-card-footer">
          <div><span className="muted-label">Turar joy</span><strong>{dateRangeLabel(stay)}</strong></div>
          <button className="button button-primary button-small" onClick={() => onBook(room)}>
            Xonani tanlash <Icon name="arrow" size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}

function BookingDialog({ room, stay, onClose, onCreated }) {
  const [draft, setDraft] = useState({ guestName: '', guestEmail: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const intentKey = useRef(createIntentKey());
  const dialogRef = useRef(null);
  const returnFocus = useRef(document.activeElement);
  const dialogMounted = useRef(false);

  function updateDraft(event) {
    intentKey.current = createIntentKey();
    setError('');
    setDraft(current => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    const booking = { ...draft, room: room.room, ...stay };
    try {
      const response = await retryBooking(({ signal }) => api.reserveRaw(booking, intentKey.current, signal));
      const result = await api.readResponse(response);
      onCreated(result);
    } catch (failure) {
      setError(failure.message || 'Bronni saqlab bo‘lmadi. Qayta urinib ko‘ring.');
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  useEffect(() => {
    dialogMounted.current = true;
    return () => {
      dialogMounted.current = false;
      window.setTimeout(() => {
        if (!dialogMounted.current) returnFocus.current?.focus?.();
      }, 0);
    };
  }, []);

  function keepTabInside(event) {
    if (event.key !== 'Tab') return;
    const focusable = [...(dialogRef.current?.querySelectorAll('button:not([disabled]), input:not([disabled])') || [])];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={event => event.target === event.currentTarget && !submitting && onClose()}>
      <section ref={dialogRef} className="booking-dialog" role="dialog" aria-modal="true" aria-labelledby="booking-title" aria-describedby="booking-intro" onKeyDown={keepTabInside}>
        <div className="dialog-topline"><span className="dialog-symbol"><Icon name="bed" size={20} /></span><button className="icon-button" aria-label="Yopish" onClick={onClose} disabled={submitting}><Icon name="close" /></button></div>
        <span className="eyebrow">BRONNI RASMIYLASHTIRISH</span>
        <h2 id="booking-title">Safaringizni boshlang</h2>
        <p className="dialog-intro" id="booking-intro">{room.room} · {room.type === 'deluxe' ? 'Deluxe xona' : 'Standard xona'} · {dateRangeLabel(stay)}</p>
        <form className="booking-form" onSubmit={submit}>
          <label className="field"><span>Mehmonning to‘liq ismi</span><input autoFocus name="guestName" autoComplete="name" placeholder="Masalan, Mirkomil Mirxomidov" value={draft.guestName} onChange={updateDraft} maxLength={120} required /></label>
          <label className="field"><span>Elektron pochta</span><input name="guestEmail" type="email" autoComplete="email" placeholder="mehmon@email.com" value={draft.guestEmail} onChange={updateDraft} maxLength={254} required /></label>
          {error && <div className="inline-alert" role="alert"><Icon name="shield" size={17} /><span>{error}</span></div>}
          <div className="dialog-assurance"><Icon name="shield" size={16} /><span>Bron takroriy so‘rovda ham xavfsiz qayta tekshiriladi.</span></div>
          <button className="button button-primary button-wide" type="submit" disabled={submitting}>
            {submitting ? <><span className="spinner" /> Saqlanmoqda…</> : <>Bronni tasdiqlash <Icon name="arrow" size={17} /></>}
          </button>
        </form>
      </section>
    </div>
  );
}

function ReservationDetails({ reservation, onCancel, cancelPending, setCancelPending, cancelling }) {
  const cancelled = reservation.status === 'Cancelled';
  return (
    <article className="reservation-card">
      <div className="reservation-card-top">
        <div className="reservation-mark"><Icon name="bed" size={20} /></div>
        <div className="reservation-state"><span className="eyebrow">BRON RAQAMI</span><strong>{reservation.id}</strong></div>
        <span className={`status-pill ${cancelled ? 'status-muted' : 'status-green'}`}><span />{cancelled ? 'Bekor qilingan' : 'Tasdiqlangan'}</span>
      </div>
      <div className="reservation-divider" />
      <div className="reservation-details-grid">
        <div><span>Mehmon</span><strong>{reservation.guestName}</strong></div>
        <div><span>Xona</span><strong>{reservation.room}</strong></div>
        <div><span>Kelish</span><strong>{formatDate(reservation.checkIn)}</strong></div>
        <div><span>Ketish</span><strong>{formatDate(reservation.checkOut)}</strong></div>
        <div className="reservation-email"><span>Elektron pochta</span><strong>{reservation.guestEmail}</strong></div>
      </div>
      {!cancelled && (
        <div className="reservation-actions">
          {cancelPending ? <div className="cancel-confirm"><span>Bronni bekor qilamizmi?</span><button className="button button-danger button-small" onClick={onCancel} disabled={cancelling}>{cancelling ? 'Bekor qilinmoqda…' : 'Ha, bekor qilish'}</button><button className="button button-quiet button-small" onClick={() => setCancelPending(false)} disabled={cancelling}>Ortga</button></div>
            : <button className="button button-quiet button-small" onClick={() => setCancelPending(true)}>Bronni bekor qilish</button>}
        </div>
      )}
    </article>
  );
}

function Overview({ stay, onStayChange, rooms, searching, searchError, searchDone, onSearch, onBook }) {
  return (
    <>
      <section className="welcome-panel">
        <div className="welcome-copy">
          <span className="welcome-kicker"><span className="welcome-dot" /> QABULXONA ISH JOYI</span>
          <h2>Mehmonlar uchun<br /><em>yaxshi joy toping.</em></h2>
          <p>Qulay sanalarni belgilang, bo‘sh xonalarni ko‘ring va bronni bir necha qadamda rasmiylashtiring.</p>
          <div className="welcome-foot"><span className="welcome-line" /> <span>Har bir tashrif e’tibor bilan boshlanadi</span></div>
        </div>
        <div className="welcome-visual" aria-hidden="true">
          <div className="sun-disc" /><div className="visual-arch arch-back" /><div className="visual-arch arch-front" />
          <div className="visual-seat"><div /><span /></div><div className="visual-plant plant-one" /><div className="visual-plant plant-two" />
          <div className="visual-caption">STAY <span>·</span> SERVICE</div>
        </div>
      </section>

      <section className="search-section" aria-labelledby="stay-search-title">
        <div className="section-heading search-heading"><div><span className="eyebrow">XONALAR</span><h2 id="stay-search-title">Qolish sanalarini tanlang</h2></div><span className="secure-note"><Icon name="shield" size={15} /> Sana oralig‘i tekshiriladi</span></div>
        <form className="stay-search" onSubmit={onSearch}>
          <label className="date-field"><span className="date-icon"><Icon name="calendar" /></span><span className="field-stack"><span>Kelish sanasi</span><input type="date" value={stay.checkIn} onChange={event => onStayChange('checkIn', event.target.value)} required /></span></label>
          <span className="date-connector" aria-hidden="true" />
          <label className="date-field"><span className="date-icon"><Icon name="moon" /></span><span className="field-stack"><span>Ketish sanasi</span><input type="date" value={stay.checkOut} min={stay.checkIn || undefined} onChange={event => onStayChange('checkOut', event.target.value)} required /></span></label>
          <button className="button button-primary search-button" type="submit" disabled={searching || !stay.checkIn || !stay.checkOut || stay.checkOut <= stay.checkIn}>
            {searching ? <><span className="spinner" /> Qidirilmoqda</> : <>Xonalarni qidirish <Icon name="arrow" size={17} /></>}
          </button>
        </form>
        {searchError && <div className="inline-alert search-alert" role="alert"><Icon name="shield" size={17} /><span>{searchError}</span></div>}
      </section>

      <section className="room-results" aria-live="polite">
        <div className="section-heading results-heading"><div><span className="eyebrow">MAVJUDLIK</span><h2>{searchDone ? 'Siz uchun mavjud xonalar' : 'Qidiruv natijalari'}</h2></div>{searchDone && <span className="result-count">{rooms.length} ta xona</span>}</div>
        {!searchDone && <div className="empty-state"><div className="empty-symbol"><Icon name="calendar" size={22} /></div><div><strong>Avval sanalarni tanlang</strong><p>Mavjudlik tanlangan qolish davri bo‘yicha tekshiriladi.</p></div></div>}
        {searchDone && rooms.length === 0 && <div className="empty-state"><div className="empty-symbol"><Icon name="search" size={22} /></div><div><strong>Bu sanalarda xona topilmadi</strong><p>Boshqa kelish va ketish sanalarini tanlab ko‘ring.</p></div></div>}
        {searchDone && rooms.length > 0 && <div className="room-grid">{rooms.map(room => <RoomCard key={room.room} room={room} stay={stay} onBook={onBook} />)}</div>}
      </section>
    </>
  );
}

function ReservationsView({ onNotice, initialReservationId }) {
  const [reservationId, setReservationId] = useState(initialReservationId || '');
  const [reservation, setReservation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cancelPending, setCancelPending] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!initialReservationId) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    api.reservation(initialReservationId).then(value => {
      if (active) setReservation(value);
    }).catch(failure => {
      if (active) setError(failure.message || 'Bronni topib bo‘lmadi.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [initialReservationId]);

  async function lookup(event) {
    event.preventDefault();
    const id = reservationId.trim().toUpperCase();
    if (!id) return;
    setLoading(true); setError(''); setReservation(null); setCancelPending(false);
    try { setReservation(await api.reservation(id)); }
    catch (failure) { setError(failure.message || 'Bronni topib bo‘lmadi.'); }
    finally { setLoading(false); }
  }

  async function cancel() {
    setCancelling(true); setError('');
    try {
      await api.cancel(reservation.id);
      setReservation(current => ({ ...current, status: 'Cancelled' }));
      setCancelPending(false);
      onNotice(`Bron ${reservation.id} bekor qilindi.`);
    } catch (failure) { setError(failure.message || 'Bronni bekor qilib bo‘lmadi.'); }
    finally { setCancelling(false); }
  }

  return (
    <section className="page-card lookup-page">
      <div className="page-card-heading"><div className="page-card-icon"><Icon name="search" size={20} /></div><div><span className="eyebrow">BRONLAR</span><h2>Bronni toping</h2><p>Mehmonga tegishli bron raqami orqali holatini ko‘ring yoki bronni bekor qiling.</p></div></div>
      <form className="lookup-form" onSubmit={lookup}><label className="field"><span>Bron raqami</span><input value={reservationId} onChange={event => setReservationId(event.target.value)} placeholder="Masalan, R101" autoComplete="off" required /></label><button className="button button-primary" type="submit" disabled={loading || !reservationId.trim()}>{loading ? <><span className="spinner"/> Qidirilmoqda</> : <>Bronni tekshirish <Icon name="arrow" size={17}/></>}</button></form>
      {error && <div className="inline-alert" role="alert"><Icon name="shield" size={17}/><span>{error}</span></div>}
      {reservation && <ReservationDetails reservation={reservation} onCancel={cancel} cancelPending={cancelPending} setCancelPending={setCancelPending} cancelling={cancelling} />}
      {!reservation && !error && <div className="lookup-hint"><span className="hint-line"/><span>Bron tasdiqlangach, unga alohida raqam beriladi.</span></div>}
    </section>
  );
}

function OperationsView({ stats, health, onRefresh, refreshing }) {
  const cacheTotal = stats.cacheHits + stats.cacheMisses;
  const cacheRate = cacheTotal ? `${Math.round((stats.cacheHits / cacheTotal) * 100)}%` : '—';
  return (
    <div className="operations-view">
      <section className="operations-intro"><span className="eyebrow">TIZIM NAZORATI</span><h2>Jarayonlar aniq<br/><em>ko‘rinib turadi.</em></h2><p>Bu sahifadagi raqamlar joriy API jarayonidan olinadi va server qayta ishga tushsa yangidan sanaladi.</p><button className="button button-outline" onClick={onRefresh} disabled={refreshing}>{refreshing ? <span className="spinner spinner-dark"/> : <Icon name="refresh" size={16}/>} Yangilash</button></section>
      <section className="operations-panel"><div className="section-heading"><div><span className="eyebrow">JONLI KO‘RSATKICHLAR</span><h2>So‘nggi holat</h2></div><span className={`status-pill ${health === 'online' ? 'status-green' : health === 'offline' ? 'status-red' : 'status-muted'}`}><span/>{health === 'online' ? 'API faol' : health === 'offline' ? 'API bilan aloqa yo‘q' : 'Tekshirilmoqda'}</span></div>
        <div className="operations-metrics">
          <Metric label="Qidiruvlar" value={stats.searches} note="API ishga tushganidan beri" icon="search" tone="sage"/>
          <Metric label="Ma’lumotlar bazasi" value={stats.databaseQueries} note="Jami so‘rovlar" icon="grid" tone="blue"/>
          <Metric label="Kesh samarasi" value={cacheRate} note={`${stats.cacheHits} mos javob · ${stats.cacheMisses} yangilanish`} icon="activity" tone="gold"/>
          <Metric label="Bildirishnomalar" value={stats.notificationsQueued + stats.notificationsInFlight} note={`${stats.notificationsAccepted} qabul qilingan`} icon="bell" tone="rose"/>
        </div>
        <div className="queue-panel"><div className="queue-heading"><div className="queue-icon"><Icon name="bell" size={18}/></div><div><strong>Bron tasdiqlash xabarlari</strong><span>Cheklangan navbat, joriy jarayon ichida</span></div><span className={`status-pill ${stats.notificationsFailed ? 'status-red' : 'status-green'}`}><span/>{stats.notificationsFailed ? 'Xatolar bor' : 'Kuzatilmoqda'}</span></div>
          <div className="queue-stats"><div><strong>{stats.notificationsQueued}</strong><span>Navbatda</span></div><div><strong>{stats.notificationsInFlight}</strong><span>Yuborilmoqda</span></div><div><strong>{stats.notificationsCompleted}</strong><span>Yakunlandi</span></div><div><strong>{stats.notificationsFailed}</strong><span>Xatolik</span></div><div><strong>{stats.notificationsRejected}</strong><span>Sig‘madi</span></div></div>
          <p className="queue-footnote">Navbat to‘lib qolsa, bronning o‘zi bekor bo‘lmaydi. Xabar yuborish natijasi alohida hisoblanadi.</p>
        </div>
      </section>
    </div>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState('overview');
  const [stay, setStay] = useState(initialStay);
  const [rooms, setRooms] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchDone, setSearchDone] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [lastCreatedId, setLastCreatedId] = useState('');
  const [notice, setNotice] = useState('');
  const [stats, setStats] = useState(emptyStats);
  const [health, setHealth] = useState('checking');
  const [refreshing, setRefreshing] = useState(false);
  const searchSequence = useRef(0);

  const refreshStatus = useCallback(async () => {
    const [healthResult, statsResult] = await Promise.allSettled([api.health(), api.stats()]);
    setHealth(healthResult.status === 'fulfilled' ? 'online' : 'offline');
    if (statsResult.status === 'fulfilled') setStats({ ...emptyStats, ...statsResult.value });
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const [healthResult, statsResult] = await Promise.allSettled([api.health(), api.stats()]);
      if (!active) return;
      setHealth(healthResult.status === 'fulfilled' ? 'online' : 'offline');
      if (statsResult.status === 'fulfilled') setStats({ ...emptyStats, ...statsResult.value });
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 5200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function searchRooms(event) {
    event.preventDefault();
    if (!stay.checkIn || !stay.checkOut || stay.checkOut <= stay.checkIn) {
      setSearchError('Ketish sanasi kelish sanasidan keyin bo‘lishi kerak.');
      return;
    }
    const requestSequence = ++searchSequence.current;
    const staySnapshot = { ...stay };
    setSearching(true); setSearchError(''); setSearchDone(false);
    try {
      const result = await api.availability(staySnapshot);
      if (requestSequence !== searchSequence.current) return;
      setRooms(result.rooms);
      setSearchDone(true);
    } catch (failure) {
      if (requestSequence === searchSequence.current) setSearchError(failure.message || 'Xonalarni tekshirib bo‘lmadi. API ishlayotganini tekshiring.');
    } finally { if (requestSequence === searchSequence.current) setSearching(false); }
  }

  function updateStay(field, value) {
    searchSequence.current += 1;
    setSearching(false);
    setStay(current => ({ ...current, [field]: value }));
    setSearchDone(false);
    setRooms([]);
    setSearchError('');
  }

  async function onBookingCreated(result) {
    setSelectedRoom(null);
    setLastCreatedId(result.id);
    setNotice(`Bron ${result.id} tasdiqlandi. Tafsilotlari bronlar sahifasida ochildi.`);
    setActiveView('reservations');
    await refreshStatus();
  }

  const title = activeView === 'reservations' ? 'Bronlarni boshqarish' : activeView === 'operations' ? 'Tizim nazorati' : 'Mehmonxona bronlari';
  const todayLabel = new Intl.DateTimeFormat('uz-UZ', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  async function refreshOperations() {
    setRefreshing(true);
    try { await refreshStatus(); }
    finally { setRefreshing(false); }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#main-content" aria-label="Hotel Desk bosh sahifa"><span className="brand-symbol"><span/><span/><span/></span><span className="brand-word">hotel<span>desk</span><small>FRONT OFFICE</small></span></a>
        <div className="sidebar-label">ISH JOYI</div>
        <nav className="side-nav" aria-label="Asosiy menyu">
          <button className={activeView === 'overview' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveView('overview')}><Icon name="grid"/><span>Umumiy ko‘rinish</span></button>
          <button className={activeView === 'reservations' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveView('reservations')}><Icon name="bed"/><span>Bronlar</span><span className="nav-count"><Icon name="search" size={14}/></span></button>
          <button className={activeView === 'operations' ? 'nav-item active' : 'nav-item'} onClick={() => setActiveView('operations')}><Icon name="activity"/><span>Tizim holati</span></button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><span className="help-icon"><Icon name="shield" size={17}/></span><strong>Bronlar himoyalangan</strong><p>Ma’lumotlar bazasi har bir bronni sana oralig‘i bo‘yicha tekshiradi.</p></div>
        </div>
      </aside>

      <main className="main-area" id="main-content">
        <header className="topbar"><div className="breadcrumb"><span>Hotel Desk</span><i>/</i><strong>{title}</strong></div><div className="topbar-right"><span className="today-label">{todayLabel}</span><span className={`connection-pill ${health}`}><i/>{health === 'online' ? 'API faol' : health === 'offline' ? 'Aloqa yo‘q' : 'Ulanmoqda'}</span><button className="notification-button" onClick={() => setActiveView('operations')} aria-label="Bildirishnoma holati" title="Bildirishnoma navbatini ko‘rish"><Icon name="bell" size={18}/></button></div></header>
        <div className="content-wrap">
          <div className="page-title-row"><div><span className="eyebrow">{activeView === 'overview' ? 'QABULXONA' : activeView === 'reservations' ? 'MEHMONLAR XIZMATI' : 'PLATFORMA'}</span><h1>{title}</h1></div>{activeView === 'overview' && <span className="title-date"><Icon name="calendar" size={15}/>{todayLabel}</span>}</div>

          <section className="metrics-row" aria-label="Tizim ko‘rsatkichlari">
            <Metric label="Qidiruvlar" value={stats.searches} note="Joriy ishga tushish" icon="search" tone="sage"/>
            <Metric label="Ma’lumotlar bazasi" value={stats.databaseQueries} note="Bajarilgan so‘rovlar" icon="grid" tone="blue"/>
            <Metric label="Keshdan foydalanish" value={stats.cacheHits + stats.cacheMisses ? `${Math.round(stats.cacheHits / (stats.cacheHits + stats.cacheMisses) * 100)}%` : '—'} note={`${stats.cacheHits} hit · ${stats.cacheMisses} miss`} icon="activity" tone="gold"/>
            <Metric label="Xabarlar navbati" value={stats.notificationsQueued + stats.notificationsInFlight} note={`${stats.notificationsInFlight} yuborilmoqda`} icon="bell" tone="rose"/>
          </section>

          {activeView === 'overview' && <Overview stay={stay} onStayChange={updateStay} rooms={rooms} searching={searching} searchError={searchError} searchDone={searchDone} onSearch={searchRooms} onBook={setSelectedRoom}/>}
          {activeView === 'reservations' && <ReservationsView onNotice={setNotice} initialReservationId={lastCreatedId}/>}
          {activeView === 'operations' && <OperationsView stats={stats} health={health} onRefresh={refreshOperations} refreshing={refreshing}/>}

          <footer className="main-footer"><span>HOTEL DESK <i>·</i> FRONT OFFICE</span><span><Icon name="shield" size={14}/> Bron yaxlitligi ma’lumotlar bazasida himoyalangan</span></footer>
        </div>
      </main>

      {notice && <div className="toast" role="status"><span className="toast-icon"><Icon name="check" size={18}/></span><span>{notice}</span><button className="icon-button" aria-label="Xabarni yopish" onClick={() => setNotice('')}><Icon name="close" size={16}/></button></div>}
      {selectedRoom && <BookingDialog room={selectedRoom} stay={stay} onClose={() => setSelectedRoom(null)} onCreated={onBookingCreated}/>}
    </div>
  );
}
