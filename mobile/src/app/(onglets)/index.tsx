import { useFocusEffect, useRouter } from 'expo-router';
import { Car, ChevronDown, Lightbulb, MapPin, Search, Siren, type LucideIcon } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FicheLieu } from '../../components/FicheLieu';
import { Personnage } from '../../components/Personnage';
import { Texte } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { haptique } from '../../lib/haptique';
import { useLieu } from '../../lib/lieu';
import { ABIDJAN, positionActuelle, positionConnue } from '../../lib/position';
import type { Point } from '../../lib/types';
import { couleurs, espace, ombre, rayon, selonMode } from '../../theme';

/** Accueil : le temps qu'il fait et ce qui se passe là où je suis. Rien d'autre. */
export default function AccueilEcran() {
  const router = useRouter();
  const { utilisateur } = useAuth();
  const [ici, setIci] = useState<Point | null>(positionConnue());
  const [cherche, setCherche] = useState(!ici);
  // Abidjan en attendant le GPS, puis la vraie position
  const donnees = useLieu(ici ?? ABIDJAN);

  useFocusEffect(
    useCallback(() => {
      let actif = true;
      void positionActuelle()
        .catch(() => null)
        .then((p) => {
          if (!actif) return;
          if (p) setIci(p);
          setCherche(false);
        });
      return () => {
        actif = false;
      };
    }, []),
  );

  const lieu = donnees.situation?.lieu;
  const nom = ici ? (lieu?.nom ?? 'Ma position') : 'Abidjan';
  return (
    <FicheLieu
      onglets
      donnees={donnees}
      haut={
        <View style={styles.haut}>
          <Pressable onPress={() => router.push('/profil')} accessibilityRole="button" accessibilityLabel="Mon profil et mes badges">
            <Personnage nom={utilisateur?.nom ?? ''} avatar={utilisateur?.avatar} points={utilisateur?.points} badges={utilisateur?.badges?.map((b) => b.badge.code)} taille={56} />
          </Pressable>
          <Pressable onPress={() => router.push('/recherche')} accessibilityRole="button" accessibilityLabel={`${nom}. Chercher un autre endroit`} style={{ flex: 1 }}>
            <Texte variante="petit" couleur={couleurs.surEauDoux} numberOfLines={1}>
              {ici ? [lieu?.detail, 'autour de vous'].filter(Boolean).join(', ') : cherche ? 'Recherche de votre position' : 'Position non trouvée'}
            </Texte>
            <View style={styles.ligne}>
              <MapPin size={18} color="#FFFFFF" strokeWidth={2.5} />
              <Texte variante="titre3" couleur="#FFFFFF" numberOfLines={1} style={{ flexShrink: 1 }}>
                {nom}
              </Texte>
              <ChevronDown size={18} color={couleurs.surEauDoux} strokeWidth={2.5} />
            </View>
          </Pressable>
          <Pressable onPress={() => router.push('/recherche')} accessibilityRole="button" accessibilityLabel="Chercher un endroit" style={styles.verre}>
            <Search size={24} color="#FFFFFF" strokeWidth={2.4} />
          </Pressable>
        </View>
      }
      bas={
        <View style={styles.raccourcis}>
          <Raccourci icone={Siren} libelle="SOS" couleur={couleurs.surFonce} fond={couleurs.sos} onPress={() => router.push('/sos')} />
          <Raccourci icone={Car} libelle="Je conduis" couleur={couleurs.primaire} fond={couleurs.primaireDoux} onPress={() => router.push('/conduite')} />
          <Raccourci icone={Lightbulb} libelle="Conseils" couleur={couleurs.vigilance} fond={couleurs.vigilanceDoux} onPress={() => router.push('/conseils')} />
        </View>
      }
    />
  );
}

function Raccourci({ icone: Icone, libelle, couleur, fond, onPress }: { icone: LucideIcon; libelle: string; couleur: string; fond: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        haptique.appui();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={libelle}
      style={({ pressed }) => [styles.raccourci, ombre.faible, pressed ? { transform: [{ scale: 0.97 }] } : null]}
    >
      <View style={[styles.rond, { backgroundColor: fond }]}>
        <Icone size={26} color={couleur} strokeWidth={2.3} />
      </View>
      <Texte variante="petitGras">{libelle}</Texte>
    </Pressable>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    haut: { flexDirection: 'row', alignItems: 'center', gap: espace.sm },
    ligne: { flexDirection: 'row', alignItems: 'center', gap: espace.xs },
    verre: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: couleurs.verre, borderWidth: 1, borderColor: couleurs.verreBord },
    raccourcis: { flexDirection: 'row', gap: espace.sm },
    raccourci: { flex: 1, alignItems: 'center', gap: espace.s, backgroundColor: couleurs.surface, borderRadius: rayon.xl, paddingVertical: espace.m },
    rond: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  }),
);
