import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withAndroidManifest, withGradleProperties } from 'expo/config-plugins';

/** La réduction du code (R8) supprime une classe d'Android et l'app s'arrête à l'ouverture. */
const sansReduction = (c: ExpoConfig) =>
  withGradleProperties(c, (m) => {
    const cle = 'android.enableMinifyInReleaseBuilds';
    m.modResults = m.modResults.filter((l) => l.type !== 'property' || l.key !== cle);
    m.modResults.push({ type: 'property', key: cle, value: 'false' });
    return m;
  });

/** Essai automatique seulement : autorise le faux serveur local, sans https. */
const pourEssai = (c: ExpoConfig) =>
  withAndroidManifest(c, (m) => {
    m.modResults.manifest.application![0].$['android:usesCleartextTraffic'] = 'true';
    return m;
  });

/**
 * Complète app.json avec les valeurs secrètes du fichier .env :
 *  - GOOGLE_MAPS_API_KEY : clé Google Maps SDK (Android / iOS), nécessaire pour les builds,
 *    pas pour Expo Go
 *  - EAS_PROJECT_ID : identifiant du projet Expo (eas init), nécessaire aux notifications push
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const complet = sansReduction({
    ...(config as ExpoConfig),
    plugins: [
      ...(config.plugins ?? []),
      [
        'react-native-maps',
        {
          androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY,
          iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY,
        },
      ],
    ],
    extra: {
      ...config.extra,
      eas: { projectId: process.env.EAS_PROJECT_ID || config.extra?.eas?.projectId || undefined },
    },
  });
  return process.env.ESSAI_LOCAL ? pourEssai(complet) : complet;
};
