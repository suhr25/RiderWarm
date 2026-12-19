'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import {
  Flame,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Globe,
  MapPin,
  LocateFixed,
  Coffee,
  Fuel,
  Church,
  ShieldCheck,
  Heart,
  ArrowLeft,
  X,
  Navigation,
  Clock,
  Camera,
  Check,
  LoaderCircle,
  Star,
  WifiOff,
  ExternalLink,
  Smile,
  Meh,
  Frown,
  ChevronRight,
  Map as MapIcon,
} from 'lucide-react';
import { en, hi } from './messages';
import NearbySetup from './NearbySetup';
import { API, ApiError, request, Shelter, Position, types, NearbyResponse } from './api';
const MapView = dynamic(() => import('./Map'), {
  ssr: false,
  loading: () => (
    <div className="map-loading">
      <LoaderCircle className="spin" />
    </div>
  ),
});
type Screen = 'detail' | 'add' | 'coverage' | 'about' | 'rating' | null;
type Coverage = { total: number; states: { state: string; count: number }[]; updated_at: string };
const stateNames = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];
const hindiStates = [
  'अंडमान और निकोबार द्वीपसमूह',
  'आंध्र प्रदेश',
  'अरुणाचल प्रदेश',
  'असम',
  'बिहार',
  'चंडीगढ़',
  'छत्तीसगढ़',
  'दादरा और नगर हवेली और दमन और दीव',
  'दिल्ली',
  'गोवा',
  'गुजरात',
  'हरियाणा',
  'हिमाचल प्रदेश',
  'जम्मू और कश्मीर',
  'झारखंड',
  'कर्नाटक',
  'केरल',
  'लद्दाख',
  'लक्षद्वीप',
  'मध्य प्रदेश',
  'महाराष्ट्र',
  'मणिपुर',
  'मेघालय',
  'मिज़ोरम',
  'नागालैंड',
  'ओडिशा',
  'पुदुचेरी',
  'पंजाब',
  'राजस्थान',
  'सिक्किम',
  'तमिलनाडु',
  'तेलंगाना',
  'त्रिपुरा',
  'उत्तर प्रदेश',
  'उत्तराखंड',
  'पश्चिम बंगाल',
];
export default function RiderApp() {
  const [locale, setLocale] = useState<'en' | 'hi'>('en');
  useEffect(() => {
    const saved = localStorage.getItem('riderwarm-locale');
    if (saved === 'hi') setLocale('hi');
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  function toggle() {
    const next = locale === 'en' ? 'hi' : 'en';
    setLocale(next);
    localStorage.setItem('riderwarm-locale', next);
    document.documentElement.lang = next;
  }
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return (
    <NextIntlClientProvider
      timeZone="Asia/Kolkata"
      locale={locale}
      messages={locale === 'hi' ? hi : en}
    >
      <App locale={locale} toggle={toggle} />
    </NextIntlClientProvider>
  );
}
function TypeIcon({ type, size = 22 }: { type: string; size?: number }) {
  return type === 'petrol_pump' ? (
    <Fuel size={size} />
  ) : type === 'gurudwara' ? (
    <Church size={size} />
  ) : ['tea_stall', 'dhaba', 'restaurant', 'cafe', 'fast_food'].includes(type) ? (
    <Coffee size={size} />
  ) : (
    <MapPin size={size} />
  );
}
function App({ locale, toggle }: { locale: string; toggle: () => void }) {
  const t = useTranslations();
  const [position, setPosition] = useState<Position | null>(null),
    [gpsBusy, setGpsBusy] = useState(false),
    [gpsError, setGpsError] = useState(false);
  const [spots, setSpots] = useState<Shelter[]>([]),
    [searched, setSearched] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [filter, setFilter] = useState('all');
  const [screen, setScreen] = useState<Screen>(null),
    [selected, setSelected] = useState<Shelter | null>(null),
    [coverage, setCoverage] = useState<Coverage | null>(null),
    [coverageBusy, setCoverageBusy] = useState(false),
    [coverageError, setCoverageError] = useState(false);
  const [toast, setToast] = useState(''),
    [offline, setOffline] = useState(false),
    [rating, setRating] = useState(''),
    [comment, setComment] = useState(''),
    [saving, setSaving] = useState(false),
    [formError, setFormError] = useState('');
  const [photo, setPhoto] = useState<File | null>(null),
    [preview, setPreview] = useState(''),
    [spotType, setSpotType] = useState<string>('tea_stall');
  const [detailFailure, setDetailFailure] = useState<string | null>(null);
  const [totalMatches, setTotalMatches] = useState<number | null>(null);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const [photoUploads, setPhotoUploads] = useState<boolean | null>(API ? null : false);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [queryOrigin, setQueryOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [searchSource, setSearchSource] = useState<'device' | 'map'>('device');
  useEffect(() => {
    if (API)
      request<{ photo_uploads: boolean }>('/status')
        .then((status) => setPhotoUploads(status.photo_uploads))
        .catch(() => setPhotoUploads(false));
  }, []);
  const dialog = useRef<HTMLDialogElement>(null),
    form = useRef<HTMLFormElement>(null),
    results = useRef<HTMLDivElement>(null);
  const name = useCallback(
    (s: Shelter) =>
      (locale === 'hi' ? s.name_hi || s.name_en : s.name_en) ||
      t(Object.keys(en).includes(s.type) ? s.type : 'other'),
    [locale, t],
  );
  const typeName = (s: string) =>
    t(
      Object.keys(en).includes(s)
        ? s
        : ['restaurant', 'cafe', 'fast_food'].includes(s)
          ? 'tea'
          : 'other',
    );
  const locate = useCallback(
    () =>
      new Promise<Position | null>((resolve) => {
        setGpsBusy(true);
        setGpsError(false);
        if (!navigator.geolocation) {
          setGpsBusy(false);
          setGpsError(true);
          resolve(null);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (p) => {
            const next = {
              lat: p.coords.latitude,
              lng: p.coords.longitude,
              accuracy: p.coords.accuracy,
              timestamp: p.timestamp,
            };
            setPosition(next);
            setGpsBusy(false);
            resolve(next);
          },
          () => {
            setGpsBusy(false);
            setGpsError(true);
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
        );
      }),
    [],
  );
  useEffect(() => {
    void locate();
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, [locate]);
  useEffect(() => {
    if (screen) {
      dialog.current?.showModal();
    } else dialog.current?.close();
    setFormError('');
  }, [screen]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 5500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!photo) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  function exploreMap() {
    const map = document.getElementById('rider-map');
    map?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    map?.focus({ preventScroll: true });
  }
  async function loadNearby(p: { lat: number; lng: number }, category: string) {
    setBusy(true);
    setError(false);
    setSearched(true);
    setFilter(category);
    setQueryOrigin(p);
    setNextOffset(null);
    setSpots([]);
    setTotalMatches(null);
    try {
      const data = await request<NearbyResponse>(
        `/shelters/nearby?lat=${p.lat}&lng=${p.lng}&limit=20&category=${category}`,
      );
      setSpots(data.shelters);
      setTotalMatches(data.total);
      setNextOffset(data.next_offset);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      results.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
  async function loadMore() {
    if (!queryOrigin || nextOffset === null || moreBusy) return;
    setMoreBusy(true);
    try {
      const data = await request<NearbyResponse>(
        `/shelters/nearby?lat=${queryOrigin.lat}&lng=${queryOrigin.lng}&limit=20&offset=${nextOffset}&category=${filter}`,
      );
      setSpots((previous) => [
        ...new Map([...previous, ...data.shelters].map((s) => [s.id, s])).values(),
      ]);
      setTotalMatches(data.total);
      setNextOffset(data.next_offset);
    } catch {
      setToast(t('error'));
    } finally {
      setMoreBusy(false);
    }
  }
  async function find() {
    if (!API) {
      exploreMap();
      return;
    }
    const p = await locate();
    if (p) {
      setSearchSource('device');
      await loadNearby(p, 'all');
    } else setToast(t('denied'));
  }
  async function searchMapArea() {
    if (mapCenter) {
      setSearchSource('map');
      await loadNearby(mapCenter, filter);
    }
  }
  const openDetail = useCallback((s: Shelter) => {
    setSelected(s);
    setDetailFailure(null);
    setScreen('detail');
    if (API)
      request<Shelter>(`/shelters/${encodeURIComponent(s.id)}`)
        .then((fresh) =>
          setSelected((current) => (current?.id === s.id ? { ...current, ...fresh } : current)),
        )
        .catch(() => setDetailFailure(s.id));
  }, []);
  function close() {
    if (!saving) setScreen(null);
  }
  function openAdd() {
    setPhoto(null);
    setSpotType('tea_stall');
    setScreen('add');
    void locate();
  }
  async function showCoverage() {
    setScreen('coverage');
    setCoverageBusy(true);
    setCoverageError(false);
    try {
      if (API) setCoverage(await request<Coverage>('/coverage'));
    } catch {
      setCoverageError(true);
    } finally {
      setCoverageBusy(false);
    }
  }
  async function visit() {
    if (!selected) return;
    setSaving(true);
    setFormError('');
    try {
      await request(`/shelters/${selected.id}/visits`, {});
      setRating('');
      setComment('');
      setScreen('rating');
    } catch {
      setFormError(t('ratingError'));
    } finally {
      setSaving(false);
    }
  }
  async function saveRating() {
    if (!selected || !rating) return;
    setSaving(true);
    setFormError('');
    try {
      await request(`/shelters/${selected.id}/ratings`, { rating, comment });
      setScreen(null);
      setToast(t('thanks'));
      if (queryOrigin && API) {
        const data = await request<NearbyResponse>(
          `/shelters/nearby?lat=${queryOrigin.lat}&lng=${queryOrigin.lng}&limit=20&category=${filter}`,
        );
        setSpots(data.shelters);
        setTotalMatches(data.total);
        setNextOffset(data.next_offset);
      }
    } catch (error) {
      setFormError(t(error instanceof ApiError && error.status === 409 ? 'alreadyRated' : 'error'));
    } finally {
      setSaving(false);
    }
  }
  async function addSpot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!position || !photo) {
      setFormError(t('required'));
      return;
    }
    if (Date.now() - position.timestamp > 120000) {
      setFormError(t('locationStale'));
      return;
    }
    if (position.accuracy > 200) {
      setFormError(t('gpsAccuracy'));
      return;
    }
    if (!API) {
      setFormError(t('noApi'));
      return;
    }
    const data = new FormData(event.currentTarget);
    setSaving(true);
    setFormError('');
    try {
      const upload = await request<{ url: string; photo_key: string }>('/uploads/presign', {
        content_type: photo.type,
        size: photo.size,
      });
      const response = await fetch(upload.url, {
        method: 'PUT',
        headers: { 'Content-Type': photo.type },
        body: photo,
      });
      if (!response.ok) throw new Error('upload');
      const spot = await request<Shelter>('/shelters', {
        ...position,
        name: String(data.get('name')).trim(),
        name_hi: String(data.get('name_hi')).trim(),
        description: String(data.get('description')).trim(),
        state: data.get('state'),
        type: spotType,
        photo_key: upload.photo_key,
      });
      setSpots((prev) => [spot, ...prev].slice(0, 20));
      setSearched(true);
      setScreen(null);
      setToast(t('added'));
    } catch {
      setFormError(t('error'));
    } finally {
      setSaving(false);
    }
  }
  const shown = spots.filter(
    (s) =>
      filter === 'all' ||
      (filter === 'tea' &&
        ['tea_stall', 'dhaba', 'restaurant', 'cafe', 'fast_food'].includes(s.type)) ||
      (filter === 'fuel' && s.type === 'petrol_pump') ||
      (filter === 'worship' && s.type === 'gurudwara') ||
      (filter === 'shelter' && ['rest_point', 'railway', 'other'].includes(s.type)),
  );
  const navLink = selected
    ? `https://www.google.com/maps/dir/?api=1&destination=${selected.lat},${selected.lng}&travelmode=driving`
    : '';
  return (
    <div className={`app-shell${searched && spots.length ? ' has-results' : ''}`}>
      <header className="header">
        <a className="brand" href="/" aria-label="RiderWarm">
          <span className="brand-mark">
            <Flame fill="currentColor" size={23} />
          </span>
          <span>
            Rider<span className="brand-warm">Warm</span>
            <small>{t('tagline')}</small>
          </span>
        </a>
        <nav className="desktop-nav">
          <button
            onClick={() =>
              document.getElementById('explore')?.scrollIntoView({ behavior: 'smooth' })
            }
            className="nav-active"
          >
            {t('map')}
          </button>
          <button onClick={showCoverage}>{t('coverage')}</button>
          <button onClick={() => setScreen('about')}>{t('about')}</button>
        </nav>
        <div className="header-actions">
          <button className="language" onClick={toggle} aria-label={t('language')}>
            <Globe size={17} />
            <span className={locale === 'en' ? 'active-lang' : ''}>EN</span>
            <span className="lang-divider">/</span>
            <span className={locale === 'hi' ? 'active-lang' : ''}>हि</span>
          </button>
          <button className="button add-header" onClick={openAdd}>
            <Plus size={18} />
            {t('add')}
          </button>
        </div>
      </header>
      {offline && (
        <div role="status" className="offline">
          <WifiOff size={16} />
          {t('offline')}
        </div>
      )}
      <main>
        <section className="explore" id="explore">
          <div className="finder">
            <div className="intro">
              <div className="eyebrow">
                <span />
                {t('eyebrow')}
              </div>
              <h1>
                {t('title')
                  .split('\n')
                  .map((line, i) => (
                    <span key={line} className={i ? 'warm-text' : ''}>
                      {line}
                      <br />
                    </span>
                  ))}
              </h1>
              <p>{t('intro')}</p>
              <button
                className="button primary find-button"
                disabled={busy || moreBusy || (!!API && gpsBusy)}
                onClick={find}
              >
                {busy ? (
                  <LoaderCircle className="spin" />
                ) : API ? (
                  <Flame size={21} />
                ) : (
                  <MapIcon size={21} />
                )}
                <span>{busy ? t('finding') : API ? t('find') : t('map')}</span>
                <ArrowRight size={20} />
              </button>
              <div className="location-line">
                <MapPin size={14} />
                <span>
                  {gpsBusy
                    ? t('locating')
                    : searchSource === 'map' && searched
                      ? t('mapArea')
                      : gpsError
                        ? t('denied')
                        : position
                          ? t('savedLocation')
                          : t('locationNeeded')}
                </span>
              </div>
            </div>
            <div className="results" ref={results}>
              <div className="section-heading">
                <div>
                  <span className="little-label">{t('madeFor')}</span>
                  <h2>{t('nearby')}</h2>
                </div>
                <span className="heading-icon">
                  <Coffee size={22} />
                </span>
              </div>
              <p className="nearby-subtitle">{t('nearbyIntro')}</p>
              <div
                className="filters"
                role="group"
                aria-label={t('filterPlaces')}
                aria-describedby="filter-guidance"
              >
                {(['all', 'tea', 'fuel', 'worship', 'shelter'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => queryOrigin && void loadNearby(queryOrigin, f)}
                    disabled={!API || !searched || !queryOrigin || busy || moreBusy}
                    aria-pressed={filter === f}
                    className={filter === f ? 'selected' : ''}
                  >
                    {f === 'all' ? (
                      <MapPin size={15} />
                    ) : f === 'tea' ? (
                      <Coffee size={15} />
                    ) : f === 'fuel' ? (
                      <Fuel size={15} />
                    ) : f === 'worship' ? (
                      <Church size={15} />
                    ) : (
                      <ShieldCheck size={15} />
                    )}
                    <span>{t(f)}</span>
                  </button>
                ))}
              </div>
              <p className="filter-guidance" id="filter-guidance">
                {!API ? t('filterUnavailable') : !searched ? t('filterReady') : t('searchReady')}
              </p>
              {!busy && !error && totalMatches !== null && (
                <>
                  <p className="result-summary" role="status">
                    {t('resultSummary', { shown: spots.length, total: totalMatches })}
                  </p>
                  {spots.length > 0 && <p className="small-note">{t('mappedCandidateNote')}</p>}
                </>
              )}
              {searched && searchSource === 'map' && (
                <p className="small-note">{t('mapEstimate')}</p>
              )}
              <div aria-live="polite" aria-busy={busy}>
                {busy ? (
                  <div className="skeletons" aria-label={t('loading')}>
                    {[0, 1, 2].map((n) => (
                      <div key={n} className="skeleton" />
                    ))}
                  </div>
                ) : error ? (
                  <Empty
                    icon={<WifiOff />}
                    title={t('error')}
                    action={
                      <button className="text-button" onClick={find}>
                        {t('retry')}
                        <ArrowRight size={16} />
                      </button>
                    }
                  />
                ) : !API ? (
                  <NearbySetup onExplore={exploreMap} onAbout={() => setScreen('about')} />
                ) : gpsError && !queryOrigin ? (
                  <Empty
                    icon={<LocateFixed />}
                    title={t('locationNeeded')}
                    text={t('denied')}
                    action={
                      <button className="button secondary full" onClick={find}>
                        {t('locate')}
                      </button>
                    }
                  />
                ) : !searched ? (
                  <Empty icon={<LocateFixed />} title={t('ready')} text={t('readyText')} />
                ) : !spots.length ? (
                  <Empty
                    icon={<Coffee />}
                    title={t('empty')}
                    text={t('emptyText')}
                    action={
                      <button className="text-button" onClick={openAdd}>
                        {t('add')}
                        <Plus size={16} />
                      </button>
                    }
                  />
                ) : !shown.length ? (
                  <Empty
                    icon={<MapPin />}
                    title={t('noResultsFilter')}
                    action={
                      <button
                        className="text-button"
                        onClick={() => queryOrigin && void loadNearby(queryOrigin, 'all')}
                      >
                        {t('clearFilter')}
                      </button>
                    }
                  />
                ) : (
                  <div className="spot-list">
                    {shown.map((s) => (
                      <button key={s.id} className="spot-card" onClick={() => openDetail(s)}>
                        <span className="spot-icon">
                          <TypeIcon type={s.type} />
                        </span>
                        <span className="spot-copy">
                          <strong className="spot-title">{name(s)}</strong>
                          <span className="spot-meta">
                            <span>{typeName(s.type)}</span>
                            <span className="source-badge">
                              {s.source === 'osm' ? 'OSM' : t('communitySource')}
                            </span>
                          </span>
                          <span className="spot-travel">
                            <span className="spot-distance">
                              <MapPin size={13} aria-hidden="true" />
                              {s.distance_m !== undefined
                                ? t('distance', { value: s.distance_m })
                                : t('gps')}
                            </span>
                            {s.walking_seconds !== undefined ? (
                              <span className="spot-walk">
                                <Clock size={13} aria-hidden="true" />
                                {t('minutes', {
                                  value: Math.max(1, Math.ceil(s.walking_seconds / 60)),
                                })}
                              </span>
                            ) : null}
                          </span>
                          {s.rating_count > 0 && (
                            <small className="rating-inline">
                              <Star size={12} />
                              {s.rating_avg.toFixed(1)} · {t('ratings', { count: s.rating_count })}
                            </small>
                          )}
                          {s.source === 'osm' && !s.opening_hours && (
                            <small className="spot-status hours-unknown">
                              <Clock size={12} />
                              {t('hoursUnknown')}
                            </small>
                          )}
                        </span>
                        <ChevronRight size={18} />
                      </button>
                    ))}
                  </div>
                )}
                {!busy && !error && nextOffset !== null && (
                  <button className="button secondary full" onClick={loadMore} disabled={moreBusy}>
                    {moreBusy ? <LoaderCircle size={17} className="spin" /> : <Plus size={17} />}{' '}
                    {t(moreBusy ? 'loadingMore' : 'morePlaces')}
                  </button>
                )}
              </div>
            </div>
            <div className="finder-bottom">
              <ShieldCheck size={15} />
              <span>{t('real')}</span>
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                aria-label={t('osm')}
              >
                <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
          <div
            className="map-frame"
            id="rider-map"
            tabIndex={-1}
            role="region"
            aria-label={t('map')}
          >
            <MapView
              position={position}
              spots={spots}
              onSelect={openDetail}
              locale={locale}
              onCenterChange={setMapCenter}
            />
            {API && (
              <button
                className="button primary map-search-button"
                onClick={searchMapArea}
                disabled={busy || moreBusy || !mapCenter}
              >
                {busy ? <LoaderCircle className="spin" size={17} /> : <MapPin size={17} />}{' '}
                {busy ? t('finding') : t('searchArea')}
              </button>
            )}
            <div className="map-label">
              <span className="live-dot" />
              {t('warmth')}
              <small>{t('warmthText')}</small>
            </div>
            <button className="map-add" onClick={openAdd}>
              <Plus size={18} />
              {t('add')}
            </button>
            <button
              className="locate-button"
              onClick={() => void locate()}
              disabled={gpsBusy}
              aria-label={t('locate')}
            >
              {gpsBusy ? <LoaderCircle className="spin" size={21} /> : <LocateFixed size={22} />}
            </button>
            <div className="map-bottom">
              <span>
                <MapPin size={14} />
                {t('real')}
              </span>
              <span>
                OpenStreetMap <ArrowUpRight size={13} />
              </span>
            </div>
          </div>
        </section>
        <section className="values">
          <article>
            <span className="value-icon">
              <MapPin />
            </span>
            <div>
              <h3>{t('real')}</h3>
              <p>{t('realText')}</p>
            </div>
          </article>
          <article>
            <span className="value-icon">
              <Heart />
            </span>
            <div>
              <h3>{t('free')}</h3>
              <p>{t('freeText')}</p>
            </div>
          </article>
          <article>
            <span className="value-icon">
              <Coffee />
            </span>
            <div>
              <h3>{t('community')}</h3>
              <p>{t('communityText')}</p>
            </div>
            <button onClick={openAdd} aria-label={t('add')}>
              <ArrowUpRight size={22} />
            </button>
          </article>
        </section>
      </main>
      <footer>
        <div className="footer-message">
          <Flame size={17} />
          {t('footer')}
        </div>
        <span className="independent">{t('independent')}</span>
        <div className="footer-links">
          <button onClick={showCoverage}>
            {t('coverage')}
            <ArrowUpRight size={12} />
          </button>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            {t('osm')}
          </a>
        </div>
      </footer>
      <dialog
        ref={dialog}
        className={`dialog ${screen === 'coverage' ? 'wide-dialog' : ''}`}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        <div className="dialog-inner">
          <div className="dialog-top">
            <button className="back-button" onClick={close} disabled={saving}>
              <ArrowLeft size={18} />
              {t('back')}
            </button>
            <button className="icon-button" onClick={toggle} aria-label={t('language')}>
              <Globe size={18} />
              {locale === 'en' ? 'हि' : 'EN'}
            </button>
            <button
              className="icon-button"
              onClick={close}
              disabled={saving}
              aria-label={t('close')}
            >
              <X size={22} />
            </button>
          </div>
          {screen === 'detail' && selected && (
            <>
              <div className="detail-hero">
                {selected.photo_url ? (
                  <img src={selected.photo_url} alt={t('photoAlt', { name: name(selected) })} />
                ) : (
                  <>
                    <span className="hero-rings" />
                    <TypeIcon type={selected.type} size={68} />
                  </>
                )}
                <span className="hero-type">{typeName(selected.type)}</span>
              </div>
              <div className="detail-content">
                <div className="source-line">
                  <span className="source-badge">
                    {selected.source === 'osm' ? 'OSM' : t('communitySource')}
                  </span>
                  <span>{t('unverified')}</span>
                </div>
                <h2>{name(selected)}</h2>
                <p className="rating-line">
                  <Star size={17} />
                  {selected.rating_count
                    ? t('ratingLabel', { value: selected.rating_avg.toFixed(1) })
                    : t('unrated')}
                </p>
                {selected.distance_m !== undefined && (
                  <p>
                    {t('distance', { value: selected.distance_m })} ·{' '}
                    {t('minutes', {
                      value: Math.max(1, Math.ceil((selected.walking_seconds || 0) / 60)),
                    })}
                  </p>
                )}
                <p className="small-note">{t('estimate')}</p>
                <div className="detail-fact">
                  <Clock size={20} />
                  <div>
                    <h3>{t('hours')}</h3>
                    <p>{selected.opening_hours || t('unknownHours')}</p>
                  </div>
                </div>
                <div className="detail-fact">
                  <MapPin size={20} />
                  <div>
                    <h3>{t('address')}</h3>
                    <p>{selected.address || t('noAddress')}</p>
                    <small>
                      {selected.lat.toFixed(5)}, {selected.lng.toFixed(5)}
                    </small>
                  </div>
                </div>
                {selected.description && <p className="description">{selected.description}</p>}
                <p className="notice">{t('openNowNote')}</p>
                {selected.coordinate_kind === 'osm_center' && (
                  <p className="notice">{t('areaLocationNote')}</p>
                )}
                {selected.source === 'osm' && <p className="small-note">{t('riderAccess')}</p>}
                {selected.source === 'osm' ? (
                  <a
                    className="attribution"
                    href={
                      selected.osm_url ||
                      `https://www.openstreetmap.org/${selected.osm_type || 'node'}/${selected.osm_id}`
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    {t('source')}
                    <ExternalLink size={15} />
                  </a>
                ) : (
                  <p className="attribution">{t('communitySource')}</p>
                )}
                <h3 className="comments-title">{t('comments')}</h3>
                {detailFailure === selected.id ? (
                  <p className="error-text">{t('error')}</p>
                ) : selected.comments === undefined ? (
                  <p className="small-note">{t('loading')}</p>
                ) : selected.comments.length ? (
                  selected.comments.map((c, i) => (
                    <blockquote key={i}>
                      <span>{t(c.rating)}</span>
                      <p>{c.comment}</p>
                    </blockquote>
                  ))
                ) : (
                  <p className="small-note">{t('noComments')}</p>
                )}
                {formError && (
                  <p role="alert" className="error-text">
                    {formError}
                  </p>
                )}
                <div className="detail-actions">
                  <a className="button primary" href={navLink} target="_blank" rel="noreferrer">
                    <Navigation size={19} />
                    {t('navigate')}
                  </a>
                  <button className="button secondary" onClick={visit} disabled={saving}>
                    <Check size={19} />
                    {saving ? t('saving') : t('here')}
                  </button>
                </div>
              </div>
            </>
          )}
          {screen === 'add' && (
            <div className="panel-content">
              <span className="eyebrow">RIDERWARM / {t('add')}</span>
              <h2>{t('addTitle')}</h2>
              <p className="panel-intro">{t('addIntro')}</p>
              {API && photoUploads !== true && (
                <p className="notice" role="status">
                  {t(photoUploads === null ? 'photoChecking' : 'photoUnavailable')}
                </p>
              )}
              <form ref={form} onSubmit={addSpot}>
                <div className="mini-map">
                  <MapView position={position} spots={[]} onSelect={() => {}} locale={locale} />
                </div>
                <div className="gps-status">
                  <MapPin size={17} />
                  <span>
                    {position
                      ? `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}`
                      : t('gpsHelp')}
                  </span>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => void locate()}
                    aria-label={t('refreshLocation')}
                  >
                    {gpsBusy ? (
                      <LoaderCircle size={18} className="spin" />
                    ) : (
                      <LocateFixed size={18} />
                    )}
                  </button>
                </div>
                {gpsError && <p className="error-text">{t('denied')}</p>}
                <label>
                  {t('name')}
                  <input name="name" required maxLength={120} autoComplete="off" />
                </label>
                <label>
                  {t('nameHi')}
                  <input name="name_hi" lang="hi" maxLength={120} />
                </label>
                <fieldset>
                  <legend>{t('type')}</legend>
                  <div className="type-grid">
                    {types.map((type) => (
                      <button
                        type="button"
                        key={type}
                        className={spotType === type ? 'chosen' : ''}
                        onClick={() => setSpotType(type)}
                        aria-pressed={spotType === type}
                      >
                        <TypeIcon type={type} size={19} />
                        {t(type)}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label>
                  {t('state')}
                  <select name="state" required defaultValue="">
                    <option value="" disabled>
                      {t('selectState')}
                    </option>
                    {stateNames.map((s, i) => (
                      <option key={s} value={s}>
                        {locale === 'hi' ? hindiStates[i] : s}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('description')}
                  <textarea name="description" maxLength={500} rows={3} />
                </label>
                <label className="photo-picker">
                  {preview ? <img src={preview} alt={t('photoReady')} /> : <Camera size={29} />}
                  <strong>{photo ? t('photoReady') : t('photo')}</strong>
                  <span>{t('photoHelp')}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (
                        f.size > 8 * 1024 * 1024 ||
                        !['image/jpeg', 'image/png', 'image/webp'].includes(f.type)
                      ) {
                        setFormError(t('invalidPhoto'));
                        setPhoto(null);
                        return;
                      }
                      setPhoto(f);
                      setFormError('');
                    }}
                  />
                </label>
                <p className="small-note">{t('privacy')}</p>
                {formError && (
                  <p className="error-text" role="alert">
                    {formError}
                  </p>
                )}
                <button
                  type="submit"
                  className="button primary full"
                  disabled={!photo || !position || saving || gpsBusy || photoUploads !== true}
                >
                  {saving ? <LoaderCircle className="spin" size={18} /> : <Plus size={18} />}{' '}
                  {saving ? t('saving') : t('submitSpot')}
                </button>
              </form>
            </div>
          )}
          {screen === 'rating' && (
            <div className="panel-content">
              <div className="rating-flame">
                <Flame size={36} />
              </div>
              <h2>{t('ratingTitle')}</h2>
              <p className="panel-intro">{t('ratingIntro')}</p>
              <div className="rating-options">
                {(['good', 'okay', 'bad'] as const).map((value, i) => {
                  const Icon = [Smile, Meh, Frown][i];
                  return (
                    <button
                      key={value}
                      className={`${value} ${rating === value ? 'chosen' : ''}`}
                      onClick={() => setRating(value)}
                      aria-pressed={rating === value}
                    >
                      <Icon size={30} />
                      <span>{t(value)}</span>
                      {rating === value ? <Check size={22} /> : <span />}
                    </button>
                  );
                })}
              </div>
              <label>
                {t('comment')}
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={280}
                />
              </label>
              {formError && (
                <p className="error-text" role="alert">
                  {formError}
                </p>
              )}
              <button
                className="button primary full"
                onClick={saveRating}
                disabled={!rating || saving}
              >
                {saving ? t('saving') : t('submitRating')}
                <ArrowRight size={18} />
              </button>
            </div>
          )}
          {screen === 'coverage' && (
            <div className="panel-content">
              <span className="eyebrow">RIDERWARM / {t('coverage')}</span>
              <h2>{t('coverageTitle')}</h2>
              <p className="panel-intro">{t('coverageIntro')}</p>
              <div className="coverage-map">
                <MapView position={null} spots={[]} onSelect={() => {}} locale={locale} overview />
              </div>
              {!API ? (
                <Empty icon={<MapIcon />} title={t('disconnected')} text={t('disconnectedText')} />
              ) : coverageBusy ? (
                <div className="loading-state">
                  <LoaderCircle className="spin" />
                  {t('loading')}
                </div>
              ) : coverageError ? (
                <Empty
                  icon={<WifiOff />}
                  title={t('error')}
                  action={
                    <button className="text-button" onClick={showCoverage}>
                      {t('retry')}
                    </button>
                  }
                />
              ) : (
                coverage && (
                  <>
                    <div className="coverage-total">
                      <Flame size={32} />
                      <strong>
                        {coverage.total.toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN')}
                      </strong>
                      <span>{t('total')}</span>
                    </div>
                    <h3>{t('stateCounts')}</h3>
                    {coverage.states.length ? (
                      <div className="state-list">
                        {coverage.states.map((s) => (
                          <div key={s.state}>
                            <span>
                              {locale === 'hi'
                                ? hindiStates[stateNames.indexOf(s.state)] || t('unassigned')
                                : s.state === 'Unassigned'
                                  ? t('unassigned')
                                  : s.state}
                            </span>
                            <strong>
                              {s.count.toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN')}
                            </strong>
                            <div
                              className="state-bar"
                              style={{
                                width: `${coverage.total ? (s.count / coverage.total) * 100 : 0}%`,
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p>{t('noCoverage')}</p>
                    )}
                  </>
                )
              )}
              <p className="notice">{t('coverageNote')}</p>
            </div>
          )}
          {screen === 'about' && (
            <div className="panel-content about-panel">
              <div className="rating-flame">
                <Flame size={38} />
              </div>
              <h2>{t('aboutTitle')}</h2>
              <p>{t('aboutText')}</p>
              <p>{t('aboutData')}</p>
              <p>{t('privacy')}</p>
              <p className="notice">{t('review')}</p>
              <a
                className="attribution"
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
              >
                {t('osm')}
                <ExternalLink size={16} />
              </a>
              <p className="small-note">{t('independent')}</p>
              <button className="button secondary full" onClick={showCoverage}>
                {t('coverage')}
                <ArrowUpRight size={18} />
              </button>
            </div>
          )}
        </div>
      </dialog>
      {toast && (
        <div role="status" className="toast">
          <Check size={20} />
          {toast}
        </div>
      )}
    </div>
  );
}
function Empty({
  icon,
  title,
  text,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}
