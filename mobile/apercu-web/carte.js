// Carte simplifiée pour l'aperçu web (react-native-maps ne fonctionne que sur téléphone)
import React, { createContext, forwardRef, useContext, useImperativeHandle, useState } from 'react';

const Ctx = createContext(null);
export const PROVIDER_GOOGLE = 'google';

const MapView = forwardRef(function MapView({ initialRegion, children, onPress, onLongPress, userInterfaceStyle }, ref) {
  const [taille, setTaille] = useState({ w: 390, h: 760 });
  const region = initialRegion;
  useImperativeHandle(ref, () => ({ fitToCoordinates() {}, animateToRegion() {} }));
  const proj = (lat, lng) => ({
    x: ((lng - (region.longitude - region.longitudeDelta / 2)) / region.longitudeDelta) * taille.w,
    y: (((region.latitude + region.latitudeDelta / 2) - lat) / region.latitudeDelta) * taille.h,
  });
  const evenement = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { nativeEvent: { coordinate: {
      longitude: region.longitude - region.longitudeDelta / 2 + ((e.clientX - r.left) / r.width) * region.longitudeDelta,
      latitude: region.latitude + region.latitudeDelta / 2 - ((e.clientY - r.top) / r.height) * region.latitudeDelta,
    } } };
  };
  const fond = {
    position: 'absolute', inset: 0, overflow: 'hidden',
    background: userInterfaceStyle === 'dark' ? '#16293b' : 'linear-gradient(170deg,#F3F6EE 0%,#EDF2E8 50%,#E3EEF5 68%,#D3E6F3 100%)',
  };
  return React.createElement('div', {
    style: fond,
    ref: (el) => { if (el && (el.clientWidth !== taille.w || el.clientHeight !== taille.h)) setTaille({ w: el.clientWidth, h: el.clientHeight }); },
    // Clic = toucher ; clic droit = appui long
    onClick: (e) => { onPress?.(evenement(e)); },
    onContextMenu: (e) => { e.preventDefault(); onLongPress?.(evenement(e)); },
  },
    React.createElement('svg', { width: taille.w, height: taille.h, style: { position: 'absolute', inset: 0 } },
      // lagune Ébrié (décor)
      React.createElement('path', { d: `M0 ${taille.h*0.66} C ${taille.w*0.25} ${taille.h*0.58}, ${taille.w*0.5} ${taille.h*0.72}, ${taille.w} ${taille.h*0.62} L ${taille.w} ${taille.h*0.74} C ${taille.w*0.6} ${taille.h*0.82}, ${taille.w*0.3} ${taille.h*0.7}, 0 ${taille.h*0.78} Z`, fill: userInterfaceStyle === 'dark' ? '#0a3b63' : '#bcd7ee' }),
      // routes (décor)
      ...[[0.1,0.2,0.9,0.35],[0.05,0.5,0.95,0.45],[0.45,0.05,0.5,0.95],[0.2,0.9,0.75,0.1]].map(([a,b,c,d],i) =>
        React.createElement('line', { key: 'r'+i, x1: a*taille.w, y1: b*taille.h, x2: c*taille.w, y2: d*taille.h, stroke: userInterfaceStyle === 'dark' ? '#2c475f' : '#ffffff', strokeWidth: 5, strokeLinecap: 'round' })),
      React.createElement(Ctx.Provider, { value: proj }, children),
    ),
    React.createElement('div', { style: { position: 'absolute', right: 6, bottom: 2, fontSize: 9, color: '#789', fontFamily: 'sans-serif' } }, 'Aperçu web — Google Maps sur téléphone'),
  );
});
export default MapView;

/** Le clic sur un élément ne doit pas compter aussi comme un clic sur la carte. */
const toucher = (fn) => (fn ? (e) => { e.stopPropagation(); fn(e); } : undefined);

export function Polygon({ coordinates, fillColor, strokeColor, strokeWidth = 1, onPress }) {
  const proj = useContext(Ctx);
  const pts = coordinates.map((c) => { const p = proj(c.latitude, c.longitude); return `${p.x},${p.y}`; }).join(' ');
  return React.createElement('polygon', { points: pts, fill: fillColor, stroke: strokeColor, strokeWidth, onClick: toucher(onPress), style: { cursor: onPress ? 'pointer' : 'default' } });
}
export function Polyline({ coordinates, strokeColor, strokeWidth = 3 }) {
  const proj = useContext(Ctx);
  const pts = coordinates.map((c) => { const p = proj(c.latitude, c.longitude); return `${p.x},${p.y}`; }).join(' ');
  return React.createElement('polyline', { points: pts, fill: 'none', stroke: strokeColor, strokeWidth });
}
export function Marker({ coordinate, pinColor = '#C62828', title, children, onPress, accessibilityLabel }) {
  const proj = useContext(Ctx);
  const { x, y } = proj(coordinate.latitude, coordinate.longitude);
  // Marqueur personnalisé : on affiche le vrai composant, comme sur téléphone
  if (children) {
    return React.createElement('foreignObject', {
      x: x - 18, y: y - 18, width: 36, height: 36, onClick: toucher(onPress), role: 'button', 'aria-label': accessibilityLabel ?? title,
      style: { cursor: 'pointer', overflow: 'visible' },
    }, children);
  }
  return React.createElement('g', { transform: `translate(${x},${y})` },
    React.createElement('title', null, title),
    React.createElement('path', { d: 'M0 0 C -9 -12, -9 -24, 0 -26 C 9 -24, 9 -12, 0 0 Z', fill: pinColor, stroke: '#fff', strokeWidth: 1.5 }),
    React.createElement('circle', { cy: -18, r: 3.5, fill: '#fff' }));
}
export const Callout = () => null;
export const Circle = () => null;
