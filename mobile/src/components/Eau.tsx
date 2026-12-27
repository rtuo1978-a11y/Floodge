/**
 * L'eau dessinée de FlowManage : la même vague sert partout (étape « niveau d'eau », bilan, profil).
 * Immobile si « Réduire les animations » est activé.
 */
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import type { NiveauInondation } from '../lib/types';
import { couleurs, rayon, selonMode } from '../theme';
import { useMouvementReduit } from './anim';

const PERIODE = 160; // largeur d'une vague, en px : le défilement boucle sans saut

function trace(largeur: number, hauteur: number, amplitude: number) {
  let d = `M0 ${amplitude}`;
  for (let x = 0; x < largeur; x += PERIODE) {
    d += ` C ${x + PERIODE * 0.25} ${-amplitude * 0.4}, ${x + PERIODE * 0.25} ${-amplitude * 0.4}, ${x + PERIODE / 2} ${amplitude}`;
    d += ` C ${x + PERIODE * 0.75} ${amplitude * 2.4}, ${x + PERIODE * 0.75} ${amplitude * 2.4}, ${x + PERIODE} ${amplitude}`;
  }
  return `${d} V ${hauteur} H 0 Z`;
}

/** Bande de vagues qui défile. À poser en bas d'un bloc en position absolue. */
export function Vagues({
  hauteur,
  couleur,
  amplitude = 8,
  dureeMs = 5000,
  sens = 1,
  opacite = 1,
}: {
  hauteur: number;
  couleur: string;
  amplitude?: number;
  dureeMs?: number;
  sens?: 1 | -1;
  opacite?: number;
}) {
  const reduit = useMouvementReduit();
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduit) return;
    const boucle = Animated.loop(Animated.timing(x, { toValue: 1, duration: dureeMs, easing: Easing.linear, useNativeDriver: true }));
    boucle.start();
    return () => boucle.stop();
  }, [x, dureeMs, reduit]);
  const largeur = PERIODE * 8;
  const glisse = x.interpolate({ inputRange: [0, 1], outputRange: sens === 1 ? [0, -PERIODE] : [-PERIODE, 0] });
  return (
    <Animated.View style={{ width: largeur, height: hauteur, opacity: opacite, transform: [{ translateX: glisse }] }}>
      <Svg width={largeur} height={hauteur}>
        <Path d={trace(largeur, hauteur, amplitude)} fill={couleur} />
      </Svg>
    </Animated.View>
  );
}

const HAUTEUR_SCENE = 150;
const PROFONDEUR: Record<NiveauInondation, number> = { FAIBLE: 20, MODERE: 38, ELEVE: 86 };
const PLUIE = [12, 48, 88, 126, 236, 268, 304, 338, 372].map((x, i) => ({ x, y: 10 + ((i * 37) % 60) }));

/**
 * Une personne sous la pluie : l'eau monte à la hauteur du niveau choisi.
 * Le dessin dit la même chose que les mots, pour ceux qui lisent peu ou vite.
 */
export function SceneEau({ niveau }: { niveau: NiveauInondation | null }) {
  const reduit = useMouvementReduit();
  const montee = useRef(new Animated.Value(HAUTEUR_SCENE)).current;
  const cible = HAUTEUR_SCENE - (niveau ? PROFONDEUR[niveau] : 6);
  useEffect(() => {
    if (reduit) {
      montee.setValue(cible);
      return;
    }
    Animated.spring(montee, { toValue: cible, friction: 6, tension: 28, useNativeDriver: true }).start();
  }, [cible, montee, reduit]);

  return (
    <View style={styles.scene} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height={HAUTEUR_SCENE} viewBox="0 0 390 200" preserveAspectRatio="xMidYMax slice">
        {PLUIE.map((g) => (
          <Line key={g.x} x1={g.x} y1={g.y} x2={g.x - 6} y2={g.y + 18} stroke={couleurs.eauClaire} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
        ))}
        {/* Maisons au loin */}
        <G fill={couleurs.secondairePresse}>
          <Path d="M18 200 V132 L56 104 L94 132 V200 Z" />
          <Rect x={300} y={96} width={74} height={104} rx={4} />
        </G>
        <G fill={couleurs.primaireTresDoux}>
          <Rect x={46} y={146} width={20} height={26} rx={3} />
          <Rect x={314} y={112} width={16} height={18} rx={3} />
          <Rect x={344} y={112} width={16} height={18} rx={3} />
          <Rect x={314} y={146} width={16} height={18} rx={3} />
          <Rect x={344} y={146} width={16} height={18} rx={3} />
        </G>
        {/* Parapluie */}
        <Path d="M214 58 V120" stroke={couleurs.primaireFonce} strokeWidth={5} strokeLinecap="round" />
        <Path d="M152 60 C 156 20, 262 20, 266 60 C 254 50, 240 50, 228 60 C 218 50, 200 50, 190 60 C 178 50, 164 50, 152 60 Z" fill={couleurs.secondairePlein} />
        {/* Personne */}
        <Circle cx={186} cy={76} r={14} fill={couleurs.primaireFonce} />
        <Path d="M168 98 Q168 92 175 92 H198 Q205 92 205 98 V146 H168 Z" fill={couleurs.primaire} />
        <Path d="M200 100 L215 116" stroke={couleurs.primaire} strokeWidth={11} strokeLinecap="round" />
        <Path d="M177 144 V194 M196 144 V194" stroke={couleurs.primaireFonce} strokeWidth={12} strokeLinecap="round" />
      </Svg>
      <Animated.View style={[styles.eau, { transform: [{ translateY: montee }] }]}>
        <View style={StyleSheet.absoluteFill}>
          <Vagues hauteur={HAUTEUR_SCENE} couleur={couleurs.eauClaire} sens={-1} dureeMs={6500} opacite={0.55} />
        </View>
        <View style={[StyleSheet.absoluteFill, { top: 7 }]}>
          <Vagues hauteur={HAUTEUR_SCENE} couleur={couleurs.eauProfonde} dureeMs={4500} opacite={0.72} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    scene: { height: HAUTEUR_SCENE, borderRadius: rayon.xl, overflow: 'hidden', backgroundColor: couleurs.primaireDoux },
    eau: { position: 'absolute', top: 0, left: 0, right: 0, height: HAUTEUR_SCENE + 20 },
  }),
);
