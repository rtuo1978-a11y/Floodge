/** Ce qui se passe à un endroit : le verdict, puis les signalements proches. */
import { ChevronRight, CloudAlert, Volume2 } from 'lucide-react-native';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { haptique } from '../lib/haptique';
import { aplat, ilYa, NIVEAUX_ALERTE, NIVEAUX_INONDATION, NIVEAUX_SITUATION } from '../lib/format';
import type { Situation } from '../lib/types';
import { lire } from '../lib/voix';
import { couleurs, espace, rayon, selonMode } from '../theme';
import { Texte } from './ui';

const metres = (km: number) => (km < 1 ? `à ${Math.round((km * 1000) / 10) * 10} m` : `à ${km.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`);

export function Verdict({ s }: { s: Situation }) {
  const n = NIVEAUX_SITUATION[s.niveau];
  const a = aplat(n);
  return (
    <View style={[styles.verdict, { backgroundColor: n.doux }]} accessibilityLiveRegion="polite">
      <View style={[styles.rond, { backgroundColor: a.fond }]}>
        <n.icone size={28} color={a.texte} strokeWidth={2.4} />
      </View>
      <View style={{ flex: 1 }}>
        <Texte variante="titre2" couleur={n.couleur}>
          {s.titre}
        </Texte>
        <Texte variante="petit">{s.raison}</Texte>
      </View>
      <Pressable
        onPress={() => {
          haptique.selection();
          void lire(`${s.lieu.nom ?? 'Ici'}. ${s.titre}. ${s.raison}`);
        }}
        accessibilityRole="button"
        accessibilityLabel="Écouter"
        hitSlop={6}
        style={styles.ecouter}
      >
        <Volume2 size={22} color={n.couleur} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

/** Vigilances officielles. Ne s'affiche que s'il y en a : une absence n'est jamais présentée comme une bonne nouvelle. */
export function Vigilances({ s }: { s: Situation }) {
  return s.sodexam.vigilances.map((v) => {
    const n = NIVEAUX_ALERTE[v.niveau];
    return (
      <View key={v.id} style={[styles.vigilance, { borderColor: aplat(n).fond }]}>
        <CloudAlert size={24} color={n.couleur} strokeWidth={2.2} />
        <View style={{ flex: 1 }}>
          <Texte variante="legende" couleur={n.couleur}>
            Vigilance SODEXAM
          </Texte>
          <Texte variante="corpsGras">{v.titre}</Texte>
          {v.message ? <Texte variante="petit">{v.message}</Texte> : null}
        </View>
      </View>
    );
  });
}

export function SignalementsProches({ s, max = 3, onOuvrir }: { s: Situation; max?: number; onOuvrir: (id: string) => void }) {
  return s.signalements.slice(0, max).map((x, i) => {
    const n = NIVEAUX_INONDATION[x.niveau];
    return (
      <Pressable
        key={x.id}
        onPress={() => onOuvrir(x.id)}
        accessibilityRole="button"
        accessibilityLabel={`${n.libelle}, ${metres(x.distanceKm)}, ${ilYa(x.createdAt)}. ${x.description}`}
        style={({ pressed }) => [styles.ligne, i ? styles.trait : null, pressed ? { opacity: 0.6 } : null]}
      >
        {x.photoUrl ? (
          <Image source={{ uri: x.photoUrl }} style={styles.photo} />
        ) : (
          <View style={[styles.photo, { backgroundColor: aplat(n).fond, alignItems: 'center', justifyContent: 'center' }]}>
            <n.icone size={26} color={aplat(n).texte} strokeWidth={2.3} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Texte variante="corpsGras" numberOfLines={1}>
            {x.description}
          </Texte>
          <Texte variante="petit" couleur={couleurs.texteSecondaire} numberOfLines={1}>
            {n.libelle}, {metres(x.distanceKm)}, {ilYa(x.createdAt)}
          </Texte>
        </View>
        <ChevronRight size={20} color={couleurs.texteDesactive} />
      </Pressable>
    );
  });
}

const styles = selonMode(() =>
  StyleSheet.create({
    verdict: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, borderRadius: rayon.l, padding: espace.m },
    rond: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
    ecouter: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    vigilance: { flexDirection: 'row', gap: espace.sm, borderWidth: 2, borderRadius: rayon.l, padding: espace.m, backgroundColor: couleurs.surface },
    ligne: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, paddingVertical: espace.sm, minHeight: 72 },
    trait: { borderTopWidth: 1, borderTopColor: couleurs.bordure },
    photo: { width: 52, height: 52, borderRadius: rayon.m },
  }),
);
