import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { couleurs, espace, rayon, selonMode } from '../theme';
import type { ResumeRapport } from '../lib/types';
import { haptique } from '../lib/haptique';
import { Texte } from './ui';

const HAUTEUR = 150;
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const nomMois = (m: string) => MOIS[Number(m.slice(5)) - 1];
const s = (n: number) => (n > 1 ? 's' : '');

/** Inondations et points noirs par mois. Toucher (ou survoler) un mois affiche ses deux valeurs. */
export function GraphiqueMois({ donnees }: { donnees: ResumeRapport['evolution'] }) {
  const [choisi, setChoisi] = useState<string | null>(null);
  const max = Math.max(1, ...donnees.flatMap((d) => [d.inondations, d.pointsNoirs]));
  const actif = donnees.find((d) => d.mois === choisi) ?? donnees[donnees.length - 1];
  if (!actif) return null;
  const phrase = (d: typeof actif) => `${d.inondations} inondation${s(d.inondations)}, ${d.pointsNoirs} point${s(d.pointsNoirs)} noir${s(d.pointsNoirs)}`;
  return (
    <View>
      <View style={styles.legende}>
        {[
          { nom: 'Inondations', c: couleurs.serieEau },
          { nom: 'Points noirs', c: couleurs.serieCauses },
        ].map((x) => (
          <View key={x.nom} style={styles.entree}>
            <View style={[styles.carre, { backgroundColor: x.c }]} />
            <Texte variante="petit">{x.nom}</Texte>
          </View>
        ))}
      </View>
      <View style={styles.zone}>
        {donnees.map((d) => (
          <Pressable
            key={d.mois}
            style={[styles.mois, d === actif ? { backgroundColor: couleurs.primaireDoux } : null]}
            onPress={() => {
              haptique.selection();
              setChoisi(d.mois);
            }}
            onHoverIn={() => setChoisi(d.mois)}
            accessibilityRole="button"
            accessibilityLabel={`${nomMois(d.mois)} ${d.mois.slice(0, 4)} : ${phrase(d)}`}
          >
            <View style={styles.barres}>
              <View style={[styles.barre, { height: (d.inondations / max) * HAUTEUR, backgroundColor: couleurs.serieEau }]} />
              <View style={[styles.barre, { height: (d.pointsNoirs / max) * HAUTEUR, backgroundColor: couleurs.serieCauses }]} />
            </View>
            {donnees.length <= 7 ? (
              <Texte variante="petit" couleur={couleurs.texteSecondaire} numberOfLines={1}>
                {nomMois(d.mois)}
              </Texte>
            ) : (
              // Une année : l'initiale suffit, la phrase du dessous donne le mois en entier
              <Texte variante="petit" couleur={couleurs.texteSecondaire}>
                {nomMois(d.mois)[0].toUpperCase()}
              </Texte>
            )}
          </Pressable>
        ))}
      </View>
      <View style={styles.detail} accessibilityLiveRegion="polite">
        <Texte variante="corpsGras">
          {nomMois(actif.mois)} {actif.mois.slice(0, 4)} : {phrase(actif)}
        </Texte>
      </View>
    </View>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    legende: { flexDirection: 'row', gap: espace.m, marginBottom: espace.sm },
    entree: { flexDirection: 'row', alignItems: 'center', gap: espace.xs },
    carre: { width: 12, height: 12, borderRadius: 3 },
    zone: { flexDirection: 'row' },
    mois: { flex: 1, alignItems: 'center', borderRadius: rayon.s, paddingTop: espace.s, paddingBottom: espace.xs },
    barres: {
      height: HAUTEUR,
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'center',
      gap: 2,
      borderBottomWidth: 1,
      borderBottomColor: couleurs.bordureForte,
      paddingHorizontal: 2,
      marginBottom: espace.xs,
    },
    barre: { flex: 1, maxWidth: 22, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
    detail: { marginTop: espace.s },
  }),
);
