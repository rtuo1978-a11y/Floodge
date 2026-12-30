// Carte de la version web : Leaflet + OpenStreetMap, avec les mêmes composants que react-native-maps
// (qui n'existe que sur téléphone, où la carte est celle de Google).
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import React, { createContext, forwardRef, useContext, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const Carte = createContext(null);
export const PROVIDER_GOOGLE = 'google';
const latlng = (p) => [p.latitude, p.longitude];
const point = (e) => ({ nativeEvent: { coordinate: { latitude: e.latlng.lat, longitude: e.latlng.lng } } });
const limites = (r) => [
  [r.latitude - r.latitudeDelta / 2, r.longitude - r.longitudeDelta / 2],
  [r.latitude + r.latitudeDelta / 2, r.longitude + r.longitudeDelta / 2],
];

/** Garde toujours la dernière version d'une fonction sans rattacher les écouteurs. */
function useDerniere(valeur) {
  const ref = useRef(valeur);
  ref.current = valeur;
  return ref;
}

const MapView = forwardRef(function MapView(
  { initialRegion, children, onPress, onLongPress, userInterfaceStyle, showsUserLocation, accessibilityLabel },
  ref,
) {
  const boite = useRef(null);
  const [carte, setCarte] = useState(null);
  const [grande, setGrande] = useState(false);
  const appui = useDerniere(onPress);
  const long = useDerniere(onLongPress);

  useEffect(() => {
    const c = L.map(boite.current, { zoomControl: false, attributionControl: true });
    c.fitBounds(limites(initialRegion));
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      className: userInterfaceStyle === 'dark' ? 'tuiles-nuit' : 'tuiles-jour',
    }).addTo(c);
    c.attributionControl.setPrefix(false);
    c.on('click', (e) => appui.current?.(point(e)));
    c.on('contextmenu', (e) => long.current?.(point(e))); // appui long au doigt, clic droit à la souris
    const taille = new ResizeObserver(([e]) => {
      c.invalidateSize();
      setGrande(e.contentRect.height > 400);
    });
    taille.observe(boite.current);
    setCarte(c);
    return () => {
      taille.disconnect();
      c.remove();
    };
    // La région n'est qu'un point de départ, comme sur téléphone
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      animateToRegion: (r) => carte?.flyToBounds(limites(r), { duration: 0.6 }),
      fitToCoordinates: (points, o) => {
        const m = o?.edgePadding ?? {};
        if (points.length) carte?.fitBounds(points.map(latlng), { paddingTopLeft: [m.left ?? 0, m.top ?? 0], paddingBottomRight: [m.right ?? 0, m.bottom ?? 0] });
      },
    }),
    [carte],
  );

  return (
    <div style={{ position: 'absolute', inset: 0, isolation: 'isolate' }}>
      <style>{`
        .leaflet-container { font: inherit; background: ${userInterfaceStyle === 'dark' ? '#16293b' : '#DDF1FD'}; }
        .tuiles-jour { filter: saturate(.55) brightness(1.04); }
        .tuiles-nuit { filter: invert(1) hue-rotate(180deg) saturate(.5) brightness(.85) contrast(.9); }
        /* Plein écran : la mention obligatoire passe au-dessus de la barre flottante */
        ${grande ? '.leaflet-bottom.leaflet-right { right: 50%; transform: translateX(50%); bottom: 88px; }' : ''}
        .marqueur-rn { background: none; border: 0; }
      `}</style>
      <div ref={boite} style={{ position: 'absolute', inset: 0 }} role="application" aria-label={accessibilityLabel ?? 'Carte'} />
      {carte ? (
        <Carte.Provider value={carte}>
          {showsUserLocation ? <MaPosition /> : null}
          {children}
        </Carte.Provider>
      ) : null}
    </div>
  );
});
export default MapView;

function MaPosition() {
  const carte = useContext(Carte);
  useEffect(() => {
    if (!navigator.geolocation) return;
    let rond = null;
    const suivi = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const ici = [coords.latitude, coords.longitude];
        if (rond) rond.setLatLng(ici);
        else rond = L.circleMarker(ici, { radius: 8, color: '#fff', weight: 3, fillColor: '#1E88D2', fillOpacity: 1, interactive: false }).addTo(carte);
      },
      () => undefined,
      { enableHighAccuracy: true },
    );
    return () => {
      navigator.geolocation.clearWatch(suivi);
      rond?.remove();
    };
  }, [carte]);
  return null;
}

export function Polygon({ coordinates, fillColor, strokeColor, strokeWidth = 1, onPress }) {
  const carte = useContext(Carte);
  const appui = useDerniere(onPress);
  const cle = JSON.stringify([coordinates, fillColor, strokeColor, strokeWidth]);
  useEffect(() => {
    // Les couleurs arrivent en #RRGGBBAA, que SVG comprend directement
    const forme = L.polygon(coordinates.map(latlng), { color: strokeColor, weight: strokeWidth, fillColor, fillOpacity: 1, interactive: !!appui.current, bubblingMouseEvents: false });
    forme.on('click', () => appui.current?.());
    forme.addTo(carte);
    return () => forme.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carte, cle]);
  return null;
}

export function Polyline({ coordinates, strokeColor, strokeWidth = 3 }) {
  const carte = useContext(Carte);
  const cle = JSON.stringify([coordinates, strokeColor, strokeWidth]);
  useEffect(() => {
    const ligne = L.polyline(coordinates.map(latlng), { color: strokeColor, weight: strokeWidth, interactive: false }).addTo(carte);
    return () => ligne.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carte, cle]);
  return null;
}

/** Épingle, ou le composant donné en enfant (dessiné par React dans le marqueur Leaflet). */
export function Marker({ coordinate, pinColor = '#C62828', title, children, onPress, accessibilityLabel }) {
  const carte = useContext(Carte);
  const appui = useDerniere(onPress);
  const [support] = useState(() => document.createElement('div'));
  const perso = !!children;
  const nom = accessibilityLabel ?? title ?? '';
  useEffect(() => {
    const icone = L.divIcon({ html: support, className: 'marqueur-rn', iconSize: perso ? [36, 36] : [30, 38], iconAnchor: perso ? [18, 18] : [15, 37] });
    const m = L.marker(latlng(coordinate), { icon: icone, keyboard: !!appui.current, interactive: !!appui.current, title: nom, alt: nom, bubblingMouseEvents: false });
    m.on('click', () => appui.current?.());
    m.on('keypress', (e) => e.originalEvent.key === 'Enter' && appui.current?.());
    m.addTo(carte);
    const el = m.getElement();
    if (el && nom) el.setAttribute('aria-label', nom);
    return () => m.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carte, support, perso, nom, coordinate.latitude, coordinate.longitude]);
  return createPortal(
    children ?? (
      <svg width="30" height="38" viewBox="0 0 30 38" aria-hidden="true">
        <path d="M15 37 C 4 23, 2 19, 2 14 a13 13 0 0 1 26 0 C 28 19, 26 23, 15 37 Z" fill={pinColor} stroke="#fff" strokeWidth="2" />
        <circle cx="15" cy="14" r="5" fill="#fff" />
      </svg>
    ),
    support,
  );
}
export const Callout = () => null;
export const Circle = () => null;
