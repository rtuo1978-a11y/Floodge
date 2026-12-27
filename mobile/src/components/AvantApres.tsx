import { MoveHorizontal } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { Image, PanResponder, StyleSheet, View } from 'react-native';
import { couleurs, espace, ombre, rayon, selonMode } from '../theme';
import { Texte } from './ui';

/**
 * Comparateur avant / après : on glisse la poignée pour découvrir le résultat de l'intervention.
 * Lecteur d'écran : balayer vers le haut ou le bas déplace la poignée.
 */
export function AvantApres({ avant, apres, hauteur = 240 }: { avant: string; apres: string; hauteur?: number }) {
  const [largeur, setLargeur] = useState(0);
  const [part, setPart] = useState(0.5);
  const depart = useRef(0.5);
  const courant = useRef(0.5);
  const bouger = (p: number) => {
    courant.current = Math.max(0.04, Math.min(0.96, p));
    setPart(courant.current);
  };
  const geste = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        // Laisse le défilement vertical de la page fonctionner
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          depart.current = courant.current;
        },
        onPanResponderMove: (_, g) => largeur && bouger(depart.current + g.dx / largeur),
      }),
    [largeur],
  );

  return (
    <View
      style={[styles.cadre, { height: hauteur }]}
      onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Comparaison des photos avant et après l'intervention"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(part * 100), text: `${Math.round(part * 100)} % avant` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => bouger(courant.current + (e.nativeEvent.actionName === 'increment' ? 0.2 : -0.2))}
      {...geste.panHandlers}
    >
      <Image source={{ uri: apres }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View style={[styles.avant, { width: largeur * part }]} pointerEvents="none">
        <Image source={{ uri: avant }} style={{ width: largeur, height: hauteur }} resizeMode="cover" />
      </View>
      <View style={[styles.etiquette, { left: espace.s }]} pointerEvents="none">
        <Texte variante="petitGras" couleur={couleurs.surFonce}>
          Avant
        </Texte>
      </View>
      <View style={[styles.etiquette, { right: espace.s }]} pointerEvents="none">
        <Texte variante="petitGras" couleur={couleurs.surFonce}>
          Après
        </Texte>
      </View>
      <View style={[styles.trait, { left: largeur * part - 2 }]} pointerEvents="none">
        <View style={[styles.poignee, ombre.moyenne]}>
          <MoveHorizontal size={22} color={couleurs.primaire} strokeWidth={2.4} />
        </View>
      </View>
    </View>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    cadre: { borderRadius: rayon.l, overflow: 'hidden', backgroundColor: couleurs.surfaceAlt },
    avant: { position: 'absolute', top: 0, bottom: 0, left: 0, overflow: 'hidden' },
    etiquette: {
      position: 'absolute',
      top: espace.s,
      backgroundColor: couleurs.voile,
      borderRadius: rayon.s,
      paddingHorizontal: espace.s,
      paddingVertical: espace.xs,
    },
    trait: { position: 'absolute', top: 0, bottom: 0, width: 4, backgroundColor: couleurs.surface, alignItems: 'center', justifyContent: 'center' },
    poignee: {
      width: 48,
      height: 48,
      borderRadius: rayon.rond,
      backgroundColor: couleurs.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
  }),
);
