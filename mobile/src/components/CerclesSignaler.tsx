import { Construction, Siren, WavesHorizontal, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { haptique } from '../lib/haptique';
import { couleurs, espace, ombre, selonMode } from '../theme';
import { useMouvementReduit } from './anim';
import { TexteContour } from './ui';

type Vue = ComponentRef<typeof View>;
export type ChoixSignaler = 'inondation' | 'cause' | 'sos';

/**
 * Trois grands cercles. Le halo bat doucement, grossit au survol, et remplit tout l'écran au toucher :
 * l'étape suivante garde la même couleur.
 */
export function CerclesSignaler({ onChoisir }: { onChoisir: (c: ChoixSignaler) => void }) {
  const { width, height } = useWindowDimensions();
  const reduit = useMouvementReduit();
  const racine = useRef<Vue>(null);
  const [plein, setPlein] = useState<{ x: number; y: number; couleur: string } | null>(null);
  const expansion = useRef(new Animated.Value(0)).current;
  const base = Math.min(width, 520);
  const grand = Math.round(Math.max(116, Math.min(base * 0.4, height * 0.2, 180)));
  const petit = Math.round(grand * 0.86);

  function choisir(cle: ChoixSignaler, couleur: string, cercle: Vue | null) {
    if (plein) return;
    haptique.appui();
    if (reduit || !cercle || !racine.current) return onChoisir(cle);
    racine.current.measureInWindow((rx, ry) =>
      cercle.measureInWindow((x, y, l, h) => {
        setPlein({ x: x - rx + l / 2, y: y - ry + h / 2, couleur });
        expansion.setValue(0);
        Animated.timing(expansion, { toValue: 1, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
          onChoisir(cle);
          setTimeout(() => setPlein(null), 350); // l'urgence s'ouvre par-dessus : on remet l'écran en place derrière
        });
      }),
    );
  }

  const rayonFinal = Math.hypot(width, height) * 1.1;
  return (
    <View ref={racine} style={styles.racine} collapsable={false}>
      <Cercle taille={grand} titre="L'eau monte" aide="Rue, cour ou maison inondée" icone={WavesHorizontal} couleur={couleurs.choixEau} delai={0} onPress={(v) => choisir('inondation', couleurs.choixEau, v)} />
      <View style={styles.rangee}>
        <Cercle taille={petit} titre="Point noir" aide="Caniveau bouché, ordures" icone={Construction} couleur={couleurs.choixPointNoir} delai={500} onPress={(v) => choisir('cause', couleurs.choixPointNoir, v)} />
        <Cercle taille={petit} titre="Urgence" aide="Quelqu'un est en danger" icone={Siren} couleur={couleurs.sos} delai={1000} onPress={(v) => choisir('sos', couleurs.sos, v)} />
      </View>
      {plein ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: plein.x - 50,
            top: plein.y - 50,
            width: 100,
            height: 100,
            borderRadius: 50,
            zIndex: 10,
            backgroundColor: plein.couleur,
            transform: [{ scale: expansion.interpolate({ inputRange: [0, 1], outputRange: [grand / 100, rayonFinal / 50] }) }],
          }}
        />
      ) : null}
    </View>
  );
}

function Cercle(p: { taille: number; titre: string; aide: string; icone: LucideIcon; couleur: string; delai: number; onPress: (v: Vue | null) => void }) {
  const reduit = useMouvementReduit();
  const ref = useRef<Vue>(null);
  const halo = useRef(new Animated.Value(0)).current;
  const survol = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduit) return;
    const b = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(halo, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    const t = setTimeout(() => b.start(), p.delai);
    return () => (clearTimeout(t), b.stop());
  }, [halo, reduit, p.delai]);
  const vers = (v: number) => Animated.spring(survol, { toValue: v, friction: 5, useNativeDriver: true }).start();
  const grossir = Animated.add(halo.interpolate({ inputRange: [0, 1], outputRange: [1.1, 1.22] }), survol.interpolate({ inputRange: [0, 1], outputRange: [0, 0.16] }));
  const rond = { width: p.taille, height: p.taille, borderRadius: p.taille / 2 };

  return (
    <Pressable
      onPress={() => p.onPress(ref.current)}
      onHoverIn={() => vers(1)}
      onHoverOut={() => vers(0)}
      onPressIn={() => vers(1)}
      onPressOut={() => vers(0)}
      accessibilityRole="button"
      accessibilityLabel={`${p.titre}. ${p.aide}`}
      style={styles.choix}
    >
      <View ref={ref} collapsable={false} style={[rond, { margin: p.taille * 0.13 }]}>
        <Animated.View style={[StyleSheet.absoluteFill, rond, { backgroundColor: p.couleur, opacity: 0.2, transform: [{ scale: grossir }] }]} />
        <View style={[rond, styles.disque, ombre.moyenne, { backgroundColor: p.couleur }]}>
          <p.icone size={p.taille * 0.5} color="#FFFFFF" strokeWidth={2.4} />
        </View>
      </View>
      <TexteContour variante="titre2" couleur="#FFFFFF" contour={p.couleur} centre>
        {p.titre}
      </TexteContour>
    </Pressable>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    racine: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly' },
    rangee: { flexDirection: 'row', justifyContent: 'center', gap: espace.s },
    choix: { alignItems: 'center', gap: espace.xxs },
    disque: { alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: '#FFFFFF' },
  }),
);
