// Carte Android : Leaflet + OpenStreetMap dans une WebView, avec les mêmes composants que react-native-maps.
// Elle évite la clé Google Maps, qui demande une carte bancaire. Voir metro.config.js pour le choix.
import * as Location from 'expo-location';
import { Children, forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { pageCarte } from './page';

export const PROVIDER_GOOGLE = 'google';
// Déclaratifs : MapView lit leurs propriétés, ils ne dessinent rien eux-mêmes
export const Marker = () => null;
export const Polygon = () => null;
export const Polyline = () => null;
export const Callout = () => null;
export const Circle = () => null;

// OpenStreetMap demande de savoir quelle application charge ses images
const ORIGINE = 'https://flowmanage-11ro.onrender.com/';

const echapper = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const attributs = (o) =>
  Object.entries(o)
    .filter(([k]) => k !== 'key')
    .map(([k, v]) => `${k}="${echapper(v)}"`)
    .join(' ');

/** Icône Lucide → SVG en texte. */
function svgIcone(element) {
  const icone = element?.type?.render?.(element.props, null)?.props?.icon;
  if (!icone?.node) return '';
  const { size = 24, color = '#fff', strokeWidth = 2 } = element.props;
  const formes = icone.node.map(([balise, a]) => `<${balise} ${attributs(a)}/>`).join('');
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${echapper(color)}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${formes}</svg>`;
}

function marqueur({ children, pinColor = '#C62828' }) {
  if (children) {
    const s = StyleSheet.flatten(children.props.style) ?? {};
    const l = s.width ?? 32;
    const h = s.height ?? 32;
    const style = `box-sizing:border-box;width:${l}px;height:${h}px;display:flex;align-items:center;justify-content:center;border-radius:${s.borderRadius ?? 0}px;background:${s.backgroundColor ?? pinColor};border:${s.borderWidth ?? 0}px solid ${s.borderColor ?? '#fff'}`;
    return { html: `<div style="${echapper(style)}">${svgIcone(children.props.children)}</div>`, taille: { l, h, ancre: h / 2 } };
  }
  return {
    html: `<svg width="30" height="38" viewBox="0 0 30 38"><path d="M15 37 C 4 23, 2 19, 2 14 a13 13 0 0 1 26 0 C 28 19, 26 23, 15 37 Z" fill="${echapper(pinColor)}" stroke="#fff" stroke-width="2"/><circle cx="15" cy="14" r="5" fill="#fff"/></svg>`,
    taille: { l: 30, h: 38, ancre: 37 },
  };
}

const point = (p) => ({ latitude: p.latitude, longitude: p.longitude });

/** Enfants de <MapView> → liste de formes, et fonction à appeler pour chacune. */
export function lireFormes(children) {
  const liste = [];
  const appuis = {};
  Children.toArray(children).forEach((e) => {
    const { props: p, type, key: id } = e;
    if (p.onPress) appuis[id] = p.onPress;
    const touchable = !!p.onPress;
    if (type === Polygon) liste.push({ id, genre: 'polygone', points: p.coordinates.map(point), fond: p.fillColor, trait: p.strokeColor, epaisseur: p.strokeWidth ?? 1, touchable });
    else if (type === Polyline) liste.push({ id, genre: 'ligne', points: p.coordinates.map(point), trait: p.strokeColor, epaisseur: p.strokeWidth ?? 3, touchable: false });
    else if (type === Marker) liste.push({ id, genre: 'marqueur', point: point(p.coordinate), nom: p.accessibilityLabel ?? p.title ?? '', touchable, ...marqueur(p) });
  });
  return { liste, appuis };
}

const MapView = forwardRef(function MapView({ initialRegion, children, onPress, onLongPress, userInterfaceStyle, showsUserLocation, accessibilityLabel, style }, ref) {
  const vue = useRef(null);
  const [pret, setPret] = useState(false);
  const dire = useCallback((m) => vue.current?.injectJavaScript(`window.recevoir(${JSON.stringify(m)});true;`), []);
  const sombre = userInterfaceStyle === 'dark';
  // La région n'est qu'un point de départ : la page ne se recharge que si le mode change
  const region = useRef(initialRegion).current;
  const source = useMemo(() => ({ html: pageCarte(region, sombre), baseUrl: ORIGINE }), [region, sombre]);

  const { liste, appuis } = lireFormes(children);
  const formes = JSON.stringify(liste);
  useEffect(() => {
    if (pret) dire({ type: 'formes', liste: JSON.parse(formes) });
  }, [pret, formes, dire]);

  useEffect(() => {
    if (!pret || !showsUserLocation) return;
    let suivi = null;
    let fini = false;
    (async () => {
      const { granted } = await Location.getForegroundPermissionsAsync();
      if (!granted || fini) return;
      const s = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 10 }, ({ coords }) => dire({ type: 'moi', point: point(coords) }));
      if (fini) s.remove();
      else suivi = s;
    })().catch(() => undefined);
    return () => {
      fini = true;
      suivi?.remove();
    };
  }, [pret, showsUserLocation, dire]);

  useImperativeHandle(ref, () => ({
    animateToRegion: (r) => dire({ type: 'region', region: r }),
    fitToCoordinates: (points, o) => points.length && dire({ type: 'cadrer', points: points.map(point), marges: o?.edgePadding ?? {} }),
  }), [dire]);

  function recevoir({ nativeEvent }) {
    const m = JSON.parse(nativeEvent.data);
    if (m.type === 'pret') setPret(true);
    else if (m.type === 'appui') onPress?.({ nativeEvent: { coordinate: m.point } });
    else if (m.type === 'long') onLongPress?.({ nativeEvent: { coordinate: m.point } });
    else if (m.type === 'forme') appuis[m.id]?.();
  }

  return (
    <WebView
      ref={vue}
      style={[{ backgroundColor: sombre ? '#16293b' : '#DDF1FD' }, style]}
      source={source}
      originWhitelist={['*']}
      onLoadStart={() => setPret(false)}
      onMessage={recevoir}
      onRenderProcessGone={() => vue.current?.reload()}
      onShouldStartLoadWithRequest={({ url }) => {
        if (url === ORIGINE || url.startsWith('about:') || url.startsWith('data:')) return true;
        void Linking.openURL(url);
        return false;
      }}
      nestedScrollEnabled
      overScrollMode="never"
      setSupportMultipleWindows={false}
      textZoom={100}
      accessibilityLabel={accessibilityLabel ?? 'Carte'}
    />
  );
});
export default MapView;
