import * as Fichiers from 'expo-file-system/legacy';
import * as Partage from 'expo-sharing';
import { Platform } from 'react-native';
import { API_URL, enTeteJeton, qs } from './api';

const TYPES = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const;

/** Ordinateur : téléchargement classique. Téléphone : ouvre le menu de partage (WhatsApp, e-mail, Fichiers…). */
export async function exporterRapport(format: keyof typeof TYPES, filtre: { debut: string; fin: string; commune?: string }) {
  const url = `${API_URL}/rapports/export.${format}${qs(filtre)}`;
  const nom = `flowmanage-${filtre.debut}-${filtre.fin}.${format}`;
  const echec = new Error("L'export a échoué. Vérifiez la connexion, puis réessayez.");

  if (Platform.OS === 'web') {
    const res = await fetch(url, { headers: enTeteJeton() }).catch(() => null);
    if (!res?.ok) throw echec;
    const lien = document.createElement('a');
    lien.href = URL.createObjectURL(await res.blob());
    lien.download = nom;
    lien.click();
    setTimeout(() => URL.revokeObjectURL(lien.href), 10_000);
    return;
  }
  const res = await Fichiers.downloadAsync(url, `${Fichiers.cacheDirectory}${nom}`, { headers: enTeteJeton() }).catch(() => null);
  if (res?.status !== 200) throw echec;
  await Partage.shareAsync(res.uri, { mimeType: TYPES[format], dialogTitle: 'Rapport FlowManage' });
}
