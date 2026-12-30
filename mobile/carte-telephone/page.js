import { CSS, JS } from './leaflet';

/**
 * Script de la page : reçoit les formes de l'app, lui renvoie les appuis.
 * Écrit comme du texte, car le moteur du téléphone (Hermes) ne conserve pas le code des fonctions.
 */
const SCRIPT = `function (region, sombre) {
  const dire = (m) => window.ReactNativeWebView.postMessage(JSON.stringify(m));
  const limites = (r) => [
    [r.latitude - r.latitudeDelta / 2, r.longitude - r.longitudeDelta / 2],
    [r.latitude + r.latitudeDelta / 2, r.longitude + r.longitudeDelta / 2],
  ];
  const ll = (p) => [p.latitude, p.longitude];
  const L = window.L;
  const c = L.map('carte', { zoomControl: false });
  c.fitBounds(limites(region));
  c.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    className: sombre ? 'nuit' : 'jour',
  }).addTo(c);

  // Appui long : 550 ms sans bouger. Le « clic » qui suit parfois le lever du doigt est ignoré.
  let minuteur = null;
  let depart = null;
  let finLong = 0;
  const annuler = () => {
    clearTimeout(minuteur);
    minuteur = null;
  };
  const boite = c.getContainer();
  boite.addEventListener('touchstart', (e) => {
    annuler();
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    depart = { x: t.clientX, y: t.clientY };
    minuteur = setTimeout(() => {
      minuteur = null;
      finLong = Date.now();
      const r = boite.getBoundingClientRect();
      const p = c.containerPointToLatLng([depart.x - r.left, depart.y - r.top]);
      dire({ type: 'long', point: { latitude: p.lat, longitude: p.lng } });
    }, 550);
  }, { passive: true });
  boite.addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (depart && Math.hypot(t.clientX - depart.x, t.clientY - depart.y) > 10) annuler();
  }, { passive: true });
  boite.addEventListener('touchend', () => {
    if (!minuteur && Date.now() - finLong < 3000) finLong = Date.now();
    annuler();
  }, { passive: true });
  boite.addEventListener('touchcancel', annuler, { passive: true });
  boite.addEventListener('contextmenu', (e) => e.preventDefault());
  const apresLong = () => Date.now() - finLong < 500;

  c.on('click', (e) => !apresLong() && dire({ type: 'appui', point: { latitude: e.latlng.lat, longitude: e.latlng.lng } }));

  const formes = {};
  let moi = null;
  function creer(f) {
    if (f.genre === 'polygone') return L.polygon(f.points.map(ll), { color: f.trait, weight: f.epaisseur, fillColor: f.fond, fillOpacity: 1, interactive: f.touchable, bubblingMouseEvents: false });
    if (f.genre === 'ligne') return L.polyline(f.points.map(ll), { color: f.trait, weight: f.epaisseur, interactive: false });
    const t = f.taille;
    const m = L.marker(ll(f.point), {
      icon: L.divIcon({ html: f.html, className: 'marqueur', iconSize: [t.l, t.h], iconAnchor: [t.l / 2, t.ancre] }),
      interactive: f.touchable,
      keyboard: f.touchable,
      alt: f.nom,
      bubblingMouseEvents: false,
    });
    m.on('add', () => f.nom && m.getElement().setAttribute('aria-label', f.nom));
    return m;
  }
  window.recevoir = (m) => {
    if (m.type === 'formes') {
      const voulues = {};
      m.liste.forEach((f) => (voulues[f.id] = f));
      // On ne redessine que ce qui a changé
      Object.keys(formes).forEach((id) => {
        if (!voulues[id] || JSON.stringify(voulues[id]) !== formes[id].cle) {
          formes[id].couche.remove();
          delete formes[id];
        }
      });
      m.liste.forEach((f) => {
        if (formes[f.id]) return;
        const couche = creer(f);
        if (f.touchable) couche.on('click', () => !apresLong() && dire({ type: 'forme', id: f.id }));
        couche.addTo(c);
        formes[f.id] = { couche, cle: JSON.stringify(f) };
      });
    } else if (m.type === 'region') c.flyToBounds(limites(m.region), { duration: 0.6 });
    else if (m.type === 'cadrer') c.fitBounds(m.points.map(ll), { paddingTopLeft: [m.marges.left || 0, m.marges.top || 0], paddingBottomRight: [m.marges.right || 0, m.marges.bottom || 0] });
    else if (m.type === 'moi') {
      if (moi) moi.setLatLng(ll(m.point));
      else moi = L.circleMarker(ll(m.point), { radius: 8, color: '#fff', weight: 3, fillColor: '#1E88D2', fillOpacity: 1, interactive: false }).addTo(c);
    }
  };
  new ResizeObserver(([e]) => {
    c.invalidateSize();
    // Plein écran : la mention obligatoire passe au-dessus du panneau
    document.body.classList.toggle('grande', e.contentRect.height > 400);
  }).observe(boite);
  dire({ type: 'pret' });
}`;

export const pageCarte = (region, sombre) => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>${CSS}
html,body,#carte{height:100%;margin:0}
body{-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.leaflet-container{font-family:sans-serif;background:${sombre ? '#16293b' : '#DDF1FD'}}
.jour{filter:saturate(.55) brightness(1.04)}
.nuit{filter:invert(1) hue-rotate(180deg) saturate(.5) brightness(.85) contrast(.9)}
.grande .leaflet-bottom.leaflet-right{right:50%;transform:translateX(50%);bottom:88px}
.marqueur{background:none;border:0}
</style></head><body><div id="carte"></div><script>${JS}</script>
<script>(${SCRIPT})(${JSON.stringify(region)},${!!sombre})</script></body></html>`;
