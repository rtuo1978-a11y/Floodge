import { ChevronRight, Siren } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View, type ViewStyle } from 'react-native';
import { haptique } from '../lib/haptique';
import { couleurs, espace, ombre, selonMode } from '../theme';
import { useMouvementReduit } from './anim';
import { Texte } from './ui';

const BOUTON = 54;

/** Urgence : on glisse la sirène jusqu'au bout. Un simple toucher ne suffit pas, pour éviter les erreurs. */
export function GlisserUrgence({ onOuvrir }: { onOuvrir: () => void }) {
  const reduit = useMouvementReduit();
  const [largeur, setLargeur] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const lueur = useRef(new Animated.Value(0)).current;
  const course = Math.max(1, largeur - BOUTON - 8);

  useEffect(() => {
    if (reduit) return;
    const b = Animated.loop(Animated.timing(lueur, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    b.start();
    return () => b.stop();
  }, [lueur, reduit]);

  const ouvrir = useRef(onOuvrir);
  ouvrir.current = onOuvrir;
  const gestes = useMemo(() => {
    const revenir = () => Animated.spring(x, { toValue: 0, friction: 6, useNativeDriver: true }).start();
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => haptique.selection(),
      onPanResponderMove: (_, g) => x.setValue(Math.max(0, Math.min(course, g.dx))),
      onPanResponderRelease: (_, g) => {
        if (g.dx >= course * 0.7) {
          haptique.fort();
          Animated.timing(x, { toValue: course, duration: 120, useNativeDriver: true }).start(() => {
            ouvrir.current();
            setTimeout(() => x.setValue(0), 600);
          });
        } else if (Math.abs(g.dx) < 6 && !reduit) {
          // Simple toucher : la sirène avance un peu pour montrer le geste
          Animated.sequence([
            Animated.timing(x, { toValue: Math.min(90, course), duration: 260, useNativeDriver: true }),
            Animated.spring(x, { toValue: 0, friction: 5, useNativeDriver: true }),
          ]).start();
        } else revenir();
      },
      onPanResponderTerminate: revenir,
    });
  }, [course, reduit, x]);

  return (
    <View style={styles.zone}>
      <View
        style={[styles.piste, ombre.moyenne]}
        onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Urgence : demander du secours"
        accessibilityHint="Glissez la sirène vers la droite. Avec un lecteur d'écran, touchez deux fois."
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => onOuvrir()}
        {...({ tabIndex: 0, onKeyDown: (e: { key?: string }) => e.key === 'Enter' && onOuvrir() } as object)}
      >
        <View style={styles.libelle} pointerEvents="none">
          <Texte variante="titre3" couleur={couleurs.surFonce}>
            Urgence ? Glissez
          </Texte>
          <View style={{ flexDirection: 'row' }}>
            {[0, 1, 2].map((i) => (
              <Animated.View
                key={i}
                style={{ marginLeft: i ? -10 : 0, opacity: reduit ? 1 : lueur.interpolate({ inputRange: [0, 0.2 + i * 0.2, 0.4 + i * 0.2, 1], outputRange: [0.35, 0.35, 1, 0.35] }) }}
              >
                <ChevronRight size={24} color={couleurs.surFonce} strokeWidth={3} />
              </Animated.View>
            ))}
          </View>
        </View>
        <Animated.View {...gestes.panHandlers} style={[styles.bouton, { transform: [{ translateX: x }] }, { touchAction: 'none', cursor: 'grab' } as unknown as ViewStyle]}>
          <Siren size={32} color={couleurs.sosPresse} strokeWidth={2.6} />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    zone: { paddingHorizontal: espace.m, paddingTop: espace.xs, paddingBottom: 28 },
    piste: { height: BOUTON + 8, borderRadius: (BOUTON + 8) / 2, backgroundColor: couleurs.sos, justifyContent: 'center' },
    libelle: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingLeft: BOUTON, gap: espace.xs },
    bouton: { position: 'absolute', left: 4, width: BOUTON, height: BOUTON, borderRadius: BOUTON / 2, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  }),
);
