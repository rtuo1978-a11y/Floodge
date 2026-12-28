import { Volume2 } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Conseil } from '../lib/types';
import { lire } from '../lib/voix';
import { couleurs, espace, ombre, rayon, selonMode } from '../theme';
import { useMouvementReduit } from './anim';
import { IllustrationConseil } from './IllustrationConseil';
import { BoutonIcone, Texte } from './ui';

const PAUSE_MS = 6000;

/** Conseils en images : ils défilent seuls, et s'arrêtent dès qu'on y touche. */
export function DefileConseils({ conseils }: { conseils: Conseil[] }) {
  const reduit = useMouvementReduit();
  const { height: hauteur } = useWindowDimensions();
  const [largeur, setLargeur] = useState(0);
  const [page, setPage] = useState(0);
  const [libre, setLibre] = useState(false);
  const defile = useRef<ComponentRef<typeof ScrollView>>(null);

  const aller = (i: number) => {
    setPage(i);
    defile.current?.scrollTo({ x: i * largeur, animated: !reduit });
  };
  useEffect(() => {
    if (libre || reduit || !largeur || conseils.length < 2) return;
    const m = setTimeout(() => aller((page + 1) % conseils.length), PAUSE_MS);
    return () => clearTimeout(m);
  }, [page, libre, reduit, largeur, conseils.length]);

  return (
    <View onLayout={(e) => setLargeur(e.nativeEvent.layout.width)} accessibilityRole="list" accessibilityLabel="Conseils en images">
      <ScrollView
        ref={defile}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScrollBeginDrag={() => setLibre(true)}
        onTouchStart={() => setLibre(true)}
        onScroll={(e) => {
          if (!largeur || (!libre && Platform.OS !== 'web')) return;
          const i = Math.round(e.nativeEvent.contentOffset.x / largeur);
          if (libre && i !== page) setPage(i);
        }}
      >
        {conseils.map((c, i) => (
          <View key={c.id} style={{ width: largeur || 320, paddingVertical: espace.xs, paddingHorizontal: 2 }} aria-hidden={i !== page}>
            <View style={[styles.carte, ombre.moyenne]}>
              <IllustrationConseil titre={c.titre} hauteur={Math.round(Math.max(130, Math.min(230, hauteur * 0.2)))} />
              <View style={styles.texte}>
                <View style={{ flex: 1 }}>
                  <Texte variante="titre2" couleur={couleurs.titre}>
                    {c.titre}
                  </Texte>
                  <Texte variante="corps" couleur={couleurs.texteSecondaire} style={{ marginTop: espace.xxs }}>
                    {c.contenu}
                  </Texte>
                </View>
                <BoutonIcone
                  icone={Volume2}
                  libelle={`Écouter : ${c.titre}`}
                  variante="primaire"
                  onPress={() => {
                    setLibre(true);
                    void lire(`${c.titre}. ${c.contenu}`);
                  }}
                />
              </View>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={styles.points}>
        {conseils.map((c, i) => (
          <Pressable
            key={c.id}
            onPress={() => {
              setLibre(true);
              aller(i);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Conseil ${i + 1} sur ${conseils.length}`}
            style={styles.ciblePoint}
          >
            <View style={[styles.point, i === page ? styles.pointActif : null]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    carte: { flex: 1, backgroundColor: couleurs.surface, borderRadius: rayon.xl, overflow: 'hidden', borderWidth: 3, borderColor: couleurs.surface },
    texte: { flexDirection: 'row', gap: espace.sm, padding: espace.m, minHeight: 124, paddingVertical: espace.sm },
    points: { flexDirection: 'row', justifyContent: 'center', marginTop: 0 },
    ciblePoint: { height: 32, minWidth: 22, alignItems: 'center', justifyContent: 'center' },
    point: { width: 9, height: 9, borderRadius: 5, backgroundColor: couleurs.bordureForte },
    pointActif: { width: 22, backgroundColor: couleurs.primaire },
  }),
);
