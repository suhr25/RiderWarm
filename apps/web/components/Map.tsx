'use client';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import type { Shelter, Position } from './api';
import { useTranslations } from 'next-intl';
export default function Map({
  position,
  spots,
  onSelect,
  locale,
  overview = false,
  onCenterChange,
}: {
  position: Position | null;
  spots: Shelter[];
  onSelect: (spot: Shelter) => void;
  locale: string;
  overview?: boolean;
  onCenterChange?: (center: { lat: number; lng: number }) => void;
}) {
  const t = useTranslations();
  const host = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    markers = useRef<L.MarkerClusterGroup | null>(null),
    rider = useRef<L.LayerGroup | null>(null);
  useEffect(() => {
    if (!host.current) return;
    const m = L.map(host.current, { zoomControl: false, attributionControl: true }).setView(
      overview ? [22.7, 79] : [28.6139, 77.209],
      overview ? 4 : 5,
    );
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    map.current = m;
    const reportCenter = () => {
      const c = m.getCenter();
      onCenterChange?.({ lat: c.lat, lng: c.lng });
    };
    m.on('moveend', reportCenter);
    reportCenter();
    rider.current = L.layerGroup().addTo(m);
    markers.current = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 50,
      spiderfyDistanceMultiplier: 1.3,
      spiderfyOnMaxZoom: true,
      spiderLegPolylineOptions: { color: '#ffb77e', weight: 1.5, opacity: 0.8 },
      iconCreateFunction: (cluster) =>
        L.divIcon({
          className: 'warm-cluster',
          html: `<span>${cluster.getChildCount()}</span>`,
          iconSize: [48, 48],
        }),
    }).addTo(m);
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
    };
  }, [overview, onCenterChange]);
  useEffect(() => {
    if (position) map.current?.setView([position.lat, position.lng], 14);
  }, [position]);
  useEffect(() => {
    const group = markers.current;
    if (!group) return;
    group.clearLayers();
    (group.options as L.MarkerClusterGroupOptions).iconCreateFunction = (
      cluster: L.MarkerCluster,
    ) => {
      const count = cluster.getChildCount();
      const label = document.createElement('span');
      label.textContent = count.toLocaleString(locale === 'hi' ? 'hi-IN' : 'en-IN');
      label.setAttribute('role', 'img');
      label.setAttribute('aria-label', t('clusterPlaces', { count }));
      return L.divIcon({ className: 'warm-cluster', html: label, iconSize: [48, 48] });
    };
    rider.current?.clearLayers();
    const labelled: { marker: L.Marker; name: string }[] = [];
    if (position) {
      L.circle([position.lat, position.lng], {
        radius: Math.min(position.accuracy, 300),
        color: '#73b9ff',
        fillOpacity: 0.1,
        weight: 1,
      }).addTo(rider.current!);
      L.circleMarker([position.lat, position.lng], {
        radius: 8,
        fillColor: '#80c4ff',
        color: '#fff',
        weight: 3,
        fillOpacity: 1,
      }).addTo(rider.current!);
    }
    spots.forEach((s) => {
      const icon = L.divIcon({
        className: 'warm-marker',
        html:
          s.type === 'petrol_pump'
            ? '<span>⛽</span>'
            : s.type === 'gurudwara'
              ? '<span>☬</span>'
              : ['railway', 'rest_point', 'other'].includes(s.type)
                ? '<span>⌂</span>'
                : '<span>☕</span>',
        iconSize: [48, 48],
        iconAnchor: [24, 24],
      });
      const marker = L.marker([s.lat, s.lng], { icon }).addTo(group);
      const name = locale === 'hi' ? s.name_hi || s.name_en : s.name_en;
      const tooltip = document.createElement('span');
      tooltip.textContent = name || t('other');
      marker.bindTooltip(tooltip, {
        direction: 'right',
        offset: [17, -19],
        className: 'place-label',
      });
      labelled.push({ marker, name: tooltip.textContent });
      marker.on('click', () => onSelect(s));
    });
    const refreshLabels = () => {
      const m = map.current;
      if (!m) return;
      const boxes: { x: number; y: number; w: number; h: number }[] = [];
      labelled.forEach(({ marker, name }) => {
        const tooltip = marker.getTooltip();
        if (!tooltip) return;
        const point = m.latLngToContainerPoint(marker.getLatLng());
        const box = {
          x: point.x + 20,
          y: point.y - 31,
          w: Math.min(180, Math.max(70, name.length * 6 + 18)),
          h: 24,
        };
        const visible =
          Boolean(marker.getElement()) &&
          m.getZoom() >= 14 &&
          m.getBounds().contains(marker.getLatLng()) &&
          boxes.length < 20 &&
          !boxes.some(
            (b) =>
              box.x < b.x + b.w + 6 &&
              box.x + box.w + 6 > b.x &&
              box.y < b.y + b.h + 4 &&
              box.y + box.h + 4 > b.y,
          );
        tooltip.options.permanent = visible;
        if (visible) {
          boxes.push(box);
          marker.openTooltip();
        } else marker.closeTooltip();
      });
    };
    const m = map.current;
    if (m && spots.length && m.getZoom() < 13)
      m.fitBounds(L.latLngBounds(spots.map((s) => [s.lat, s.lng] as [number, number])).pad(0.25), {
        maxZoom: 16,
      });
    refreshLabels();
    m?.on('zoomend moveend', refreshLabels);
    group.on('animationend spiderfied unspiderfied', refreshLabels);
    return () => {
      m?.off('zoomend moveend', refreshLabels);
      group.off('animationend spiderfied unspiderfied', refreshLabels);
    };
  }, [spots, position, onSelect, locale, overview, t]);
  return (
    <>
      <div
        ref={host}
        className="leaflet-host"
        aria-label={locale === 'hi' ? 'आसपास की जगहों का नक्शा' : 'Map of nearby places'}
      />
      <div className="map-zoom">
        <button aria-label={t('zoomIn')} onClick={() => map.current?.zoomIn()}>
          +
        </button>
        <button aria-label={t('zoomOut')} onClick={() => map.current?.zoomOut()}>
          −
        </button>
      </div>
    </>
  );
}
