import { Tabs } from 'expo-router';
import { Bell, Camera, House, Map, User, type LucideIcon } from 'lucide-react-native';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texte } from '../../components/ui';
import { haptique } from '../../lib/haptique';
import { barre, couleurs, ombre, rayon, selonMode } from '../../theme';

type BarreProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ONGLETS: Record<string, { icone: LucideIcon; libelle: string }> = {
  index: { icone: House, libelle: 'Accueil' },
  carte: { icone: Map, libelle: 'Carte' },
  signaler: { icone: Camera, libelle: 'Signaler une inondation ou un point noir' },
  alertes: { icone: Bell, libelle: 'Alertes' },
  profil: { icone: User, libelle: 'Profil' },
};

/** Barre flottante : quatre onglets avec leur nom, et « Signaler » au centre, l'action principale. */
function Barre({ state, emitter, navigateToTab }: BarreProps) {
  // Place des boutons du téléphone (retour, accueil) : sans elle, ils recouvrent les onglets
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.barre, ombre.forte, { bottom: bottom + barre.marge }]} accessibilityRole="tablist">
      {state.routes.map((r, i) => {
        const o = ONGLETS[r.name];
        if (!o) return null;
        const actif = state.index === i;
        const central = r.name === 'signaler';
        const appuyer = () => {
          haptique.selection();
          const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
          if (!actif && !e.defaultPrevented) navigateToTab(r.key);
        };
        return (
          <Pressable key={r.key} onPress={appuyer} accessibilityRole="tab" accessibilityState={{ selected: actif }} accessibilityLabel={o.libelle} style={styles.onglet}>
            {central ? (
              <View style={[styles.central, { backgroundColor: actif ? couleurs.primaireFonce : couleurs.primaire }]}>
                <o.icone size={28} color={couleurs.surPrimaire} strokeWidth={2.4} />
              </View>
            ) : (
              <>
                <o.icone size={24} color={actif ? couleurs.primaire : couleurs.texteDesactive} strokeWidth={actif ? 2.6 : 2.1} />
                <Texte variante="legende" couleur={actif ? couleurs.primaire : couleurs.texteSecondaire}>
                  {o.libelle}
                </Texte>
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function OngletsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(p) => <Barre {...p} />}>
      {Object.entries(ONGLETS).map(([nom, o]) => (
        <Tabs.Screen key={nom} name={nom} options={{ title: nom === 'signaler' ? 'Signaler' : o.libelle }} />
      ))}
    </Tabs>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    barre: { position: 'absolute', left: barre.marge, right: barre.marge, height: barre.hauteur, borderRadius: rayon.rond, backgroundColor: couleurs.barre, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, maxWidth: 520, marginHorizontal: 'auto' },
    onglet: { flex: 1, height: barre.hauteur, alignItems: 'center', justifyContent: 'center', gap: 3 },
    central: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  }),
);
