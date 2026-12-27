import * as ImagePicker from 'expo-image-picker';

/** Qualité réduite : une photo doit partir même avec un petit forfait et un réseau faible. */
const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', quality: 0.5 };

export interface PhotoChoisie {
  uri: string;
  type: string;
}

/** null si l'utilisateur annule. */
export async function choisirPhoto(source: 'camera' | 'galerie'): Promise<PhotoChoisie | null> {
  if (source === 'camera') {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) throw new Error("L'appareil photo est bloqué. Autorisez-le dans les réglages du téléphone.");
  }
  const r = source === 'camera' ? await ImagePicker.launchCameraAsync(OPTIONS) : await ImagePicker.launchImageLibraryAsync(OPTIONS);
  return r.canceled ? null : { uri: r.assets[0].uri, type: r.assets[0].mimeType ?? 'image/jpeg' };
}
