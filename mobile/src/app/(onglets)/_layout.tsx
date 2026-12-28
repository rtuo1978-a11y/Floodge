import { Tabs } from 'expo-router';
import { Bell, Camera, Lightbulb, Map, User, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { couleurs, ombre, polices } from '../../theme';

const icone = (Icone: LucideIcon) =>
  function IconeOnglet({ color, focused }: { color: unknown; focused: boolean }) {
    return (
      <View style={{ width: 52, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? couleurs.primaireDoux : 'transparent' }}>
        <Icone size={25} color={String(color ?? couleurs.texteSecondaire)} strokeWidth={focused ? 2.7 : 2.1} />
      </View>
    );
  };

/** Onglet central « Signaler » : bouton rond surélevé, l'action principale de l'app. */
function IconeSignaler({ focused }: { focused: boolean }) {
  return (
    <View
      style={[
        {
          width: 64,
          height: 64,
          borderRadius: 32,
          marginTop: -26,
          backgroundColor: focused ? couleurs.primaireFonce : couleurs.primaire,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 4,
          borderColor: couleurs.surface,
        },
        ombre.moyenne,
      ]}
    >
      <Camera size={32} color={couleurs.surPrimaire} strokeWidth={2.5} />
    </View>
  );
}

export default function OngletsLayout() {
  // Place des boutons du téléphone (retour, accueil) : sans elle, ils recouvrent les onglets
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: couleurs.primaire,
        tabBarInactiveTintColor: couleurs.texteSecondaire,
        tabBarLabelStyle: { fontFamily: polices.titreDemi, fontSize: 13 },
        tabBarStyle: { height: 74 + bottom, paddingTop: 6, paddingBottom: 8 + bottom, borderTopWidth: 0, borderTopLeftRadius: 26, borderTopRightRadius: 26, ...ombre.forte, backgroundColor: couleurs.surface },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Carte', tabBarIcon: icone(Map) }} />
      <Tabs.Screen name="alertes" options={{ title: 'Alertes', tabBarIcon: icone(Bell) }} />
      <Tabs.Screen
        name="signaler"
        options={{ title: 'Signaler', tabBarIcon: IconeSignaler, tabBarAccessibilityLabel: 'Signaler une inondation ou un point noir' }}
      />
      <Tabs.Screen name="conseils" options={{ title: 'Conseils', tabBarIcon: icone(Lightbulb) }} />
      <Tabs.Screen name="profil" options={{ title: 'Profil', tabBarIcon: icone(User) }} />
    </Tabs>
  );
}
