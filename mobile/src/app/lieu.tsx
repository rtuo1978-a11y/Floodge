import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Map } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { FicheLieu } from '../components/FicheLieu';
import { Bouton, Texte } from '../components/ui';
import { useLieu } from '../lib/lieu';
import { couleurs, espace, selonMode } from '../theme';

/** Un endroit précis : même page que l'accueil, avec tous les signalements et les prochains jours. */
export default function LieuEcran() {
  const router = useRouter();
  const p = useLocalSearchParams<{ lat: string; lng: string; nom?: string }>();
  const point = { latitude: Number(p.lat), longitude: Number(p.lng) };
  const donnees = useLieu(Number.isFinite(point.latitude) && Number.isFinite(point.longitude) ? point : null);
  const lieu = donnees.situation?.lieu;
  return (
    <FicheLieu
      complet
      donnees={donnees}
      haut={
        <View style={styles.haut}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Retour" style={styles.verre}>
            <ArrowLeft size={24} color="#FFFFFF" strokeWidth={2.4} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Texte variante="titre2" couleur="#FFFFFF" numberOfLines={1} accessibilityRole="header">
              {p.nom || lieu?.nom || 'Cet endroit'}
            </Texte>
            <Texte variante="petit" couleur={couleurs.surEauDoux} numberOfLines={1}>
              {lieu?.detail ?? ' '}
            </Texte>
          </View>
        </View>
      }
      bas={<Bouton libelle="Voir sur la carte" icone={Map} variante="secondaire" onPress={() => router.navigate({ pathname: '/carte', params: { lat: p.lat, lng: p.lng, nom: p.nom ?? '' } })} />}
    />
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    haut: { flexDirection: 'row', alignItems: 'center', gap: espace.sm },
    verre: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: couleurs.verre, borderWidth: 1, borderColor: couleurs.verreBord },
  }),
);
