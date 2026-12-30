/**
 * Badges : une médaille colorée par bonne action. Elles s'accrochent au personnage (components/Personnage.tsx)
 * et s'annoncent en plein écran quand on en gagne une.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Award, BadgeCheck, Crown, Eye, HandHeart, HeartHandshake, Recycle, ShieldCheck, Star, Waves, type LucideIcon } from 'lucide-react-native';
import { useEffect, useId, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useAuth } from '../lib/auth';
import { haptique } from '../lib/haptique';
import type { Badge } from '../lib/types';
import { couleurs, espace, ombre, rayon, selonMode } from '../theme';
import { Rebond } from './anim';
import { Personnage } from './Personnage';
import { Bouton, Texte } from './ui';

/** Du plus rare au plus courant : c'est l'ordre dans lequel ils s'affichent autour du personnage. */
export const MEDAILLES: Record<string, { icone: LucideIcon; haut: string; bas: string }> = {
  MEILLEUR_CITOYEN: { icone: Crown, haut: '#FFC93C', bas: '#D97A00' },
  PILIER: { icone: Star, haut: '#A78BFA', bas: '#6D3BE0' },
  VIGIE_QUARTIER: { icone: ShieldCheck, haut: '#4F9BFF', bas: '#0F49BD' },
  SOLIDAIRE: { icone: HeartHandshake, haut: '#FF8FB3', bas: '#D12F6A' },
  EAU_LIBRE: { icone: Waves, haut: '#3CCBE0', bas: '#0A7E9A' },
  GARDIEN_CANIVEAUX: { icone: Recycle, haut: '#5CCB74', bas: '#1D7F3A' },
  OEIL_FIABLE: { icone: BadgeCheck, haut: '#35C6B4', bas: '#0B7A70' },
  VOISIN_ATTENTIF: { icone: HandHeart, haut: '#FF9F66', bas: '#D4541A' },
  SENTINELLE: { icone: Eye, haut: '#7C9CFF', bas: '#3B56D9' },
};
const ORDRE = Object.keys(MEDAILLES);
export const plusRares = (codes: string[] = [], n = 3) => ORDRE.filter((c) => codes.includes(c)).slice(0, n);

/** Contour festonné d'une médaille, dans un carré de 100. */
const FESTON = (() => {
  const pointes = 12;
  let d = '';
  for (let i = 0; i <= pointes * 2; i++) {
    const a = (i * Math.PI) / pointes - Math.PI / 2;
    const r = i % 2 ? 43 : 49;
    const [x, y] = [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
    if (!i) d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    else if (i % 2 === 0) {
      const b = a - Math.PI / pointes;
      d += ` Q${(50 + 43 * Math.cos(b)).toFixed(1)} ${(50 + 43 * Math.sin(b)).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  }
  return `${d} Z`;
})();

export function Medaille({ code, taille = 64, gagnee = true, bord = false }: { code: string; taille?: number; gagnee?: boolean; bord?: boolean }) {
  const m = MEDAILLES[code] ?? { icone: Award, haut: '#7C9CFF', bas: '#3B56D9' };
  // Un identifiant par dessin : dans le navigateur, deux dégradés du même nom se gêneraient
  const id = `med${useId().replace(/\W/g, '')}`;
  return (
    <View style={{ width: taille, height: taille, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={taille} height={taille} viewBox="-4 -4 108 108" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={gagnee ? m.haut : couleurs.bordure} />
            <Stop offset="1" stopColor={gagnee ? m.bas : couleurs.bordure} />
          </LinearGradient>
        </Defs>
        <Path d={FESTON} fill={`url(#${id})`} stroke={bord ? '#FFFFFF' : 'none'} strokeWidth={bord ? 8 : 0} strokeLinejoin="round" />
      </Svg>
      <View style={{ zIndex: 1 }}>
        <m.icone size={taille * 0.46} color={gagnee ? '#FFFFFF' : couleurs.texteDesactive} strokeWidth={2.4} />
      </View>
    </View>
  );
}

/** Annonce les badges gagnés depuis la dernière fois sur ce téléphone. */
export function FeteBadge() {
  const { utilisateur } = useAuth();
  const [file, setFile] = useState<Badge[]>([]);
  const id = utilisateur?.id;
  const liste = utilisateur?.badges;
  const cle = liste?.map((b) => b.badge.code).sort().join(',');

  useEffect(() => {
    if (!id || !liste) return;
    const memoire = `flowmanage.badges.${id}`;
    let actif = true;
    (async () => {
      const vus = await AsyncStorage.getItem(memoire).catch(() => '');
      await AsyncStorage.setItem(memoire, cle ?? '').catch(() => null);
      // Première ouverture sur ce téléphone : les badges déjà gagnés ne sont pas une nouvelle
      if (!actif || vus === null) return;
      const connus = new Set(vus.split(','));
      const nouveaux = [...new Map(liste.map((b) => [b.badge.code, b.badge])).values()].filter((b) => !connus.has(b.code));
      if (nouveaux.length) {
        haptique.succes();
        setFile((f) => [...f, ...nouveaux]);
      }
    })();
    return () => {
      actif = false;
    };
    // La liste change d'objet à chaque rafraîchissement : seuls les codes comptent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, cle]);

  const badge = file[0];
  if (!badge || !utilisateur) return null;
  const fermer = () => setFile((f) => f.slice(1));
  return (
    <Modal transparent animationType="fade" visible onRequestClose={fermer} statusBarTranslucent>
      <View style={styles.voile}>
        <View style={[styles.feuille, ombre.forte]} accessibilityViewIsModal accessibilityLiveRegion="assertive">
          <Rebond key={badge.code}>
            <Medaille code={badge.code} taille={132} />
          </Rebond>
          <Texte variante="titre1" style={styles.centre} accessibilityRole="header">
            Nouveau badge : {badge.nom}
          </Texte>
          <Texte variante="corps" couleur={couleurs.texteSecondaire} style={styles.centre}>
            {badge.description}. Merci, vous aidez votre quartier.
          </Texte>
          <Personnage nom={utilisateur.nom} avatar={utilisateur.avatar} points={utilisateur.points} badges={[badge.code]} taille={96} />
          <Bouton libelle="Super !" onPress={fermer} />
        </View>
      </View>
    </Modal>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    voile: { flex: 1, backgroundColor: couleurs.voile, alignItems: 'center', justifyContent: 'center', padding: espace.l },
    feuille: { width: '100%', maxWidth: 380, backgroundColor: couleurs.surface, borderRadius: rayon.xl, padding: espace.l, alignItems: 'center', gap: espace.sm },
    centre: { textAlign: 'center' },
  }),
);
