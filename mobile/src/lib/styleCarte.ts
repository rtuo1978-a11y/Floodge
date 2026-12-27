import type { MapStyleElement } from 'react-native-maps';
import { modeSombre } from '../theme';

/** Fond Google Maps discret la nuit : les niveaux et les marqueurs restent ce qu'on voit en premier. */
const NUIT: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#16293b' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#a9bccc' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0b1b2b' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2c475f' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3d5d79' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0a3b63' }] },
];

/** À étaler sur <MapView> : `customMapStyle` sert à Google Maps, `userInterfaceStyle` à Plans (iPhone). */
export const styleCarte = () =>
  modeSombre() ? { customMapStyle: NUIT, userInterfaceStyle: 'dark' as const } : { userInterfaceStyle: 'light' as const };
