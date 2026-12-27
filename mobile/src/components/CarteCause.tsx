import { MapPin } from 'lucide-react-native';
import { Image, StyleSheet, View } from 'react-native';
import { ilYa, lieuCause, PRIORITES, STATUTS_CAUSE, TYPES_CAUSE } from '../lib/format';
import type { Cause } from '../lib/types';
import { couleurs, espace, rayon, selonMode } from '../theme';
import { Carte, PastilleNiveau, Texte } from './ui';

/** Un point noir dans une liste : photo, type, lieu, avancement. */
export function CarteCause({ cause: c, onPress, priorite = false }: { cause: Cause; onPress: () => void; priorite?: boolean }) {
  const t = TYPES_CAUSE[c.type];
  const st = STATUTS_CAUSE[c.statut];
  return (
    <Carte onPress={onPress} accessibilityLabel={`${t.libelle}, ${lieuCause(c)}, ${st.libelle}, ${ilYa(c.createdAt)}`}>
      <View style={styles.ligne}>
        <Image source={{ uri: c.photoUrl }} style={styles.vignette} />
        <View style={{ flex: 1, gap: espace.xs }}>
          <Texte variante="titre3" numberOfLines={2}>
            {t.libelle}
          </Texte>
          <View style={styles.lieu}>
            <MapPin size={14} color={couleurs.texteSecondaire} />
            <Texte variante="petit" couleur={couleurs.texteSecondaire} numberOfLines={1} style={{ flex: 1 }}>
              {lieuCause(c)}, {ilYa(c.createdAt)}
            </Texte>
          </View>
          <View style={styles.pastilles}>
            <PastilleNiveau s={st} />
            {priorite ? <PastilleNiveau s={PRIORITES[c.priorite]} /> : null}
          </View>
        </View>
      </View>
    </Carte>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    ligne: { flexDirection: 'row', gap: espace.sm },
    lieu: { flexDirection: 'row', alignItems: 'center', gap: espace.xs },
    vignette: { width: 88, height: 88, borderRadius: rayon.m, backgroundColor: couleurs.surfaceAlt },
    pastilles: { flexDirection: 'row', flexWrap: 'wrap', gap: espace.xs },
  }),
);
