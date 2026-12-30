import { PlusJakartaSans_500Medium, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FeteBadge } from '../components/Badge';
import { LogoComplet } from '../components/Logo';
import { ApparenceProvider, useApparence } from '../lib/apparence';
import { AuthProvider, useAuth } from '../lib/auth';
import { FileAttenteProvider } from '../lib/fileAttente';
import { activerNotifications, useEcouteNotifications } from '../lib/notifications';
import { couleurs, espace, polices } from '../theme';

function Chargement() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: couleurs.fond, gap: espace.l }}>
      <LogoComplet taille={80} vertical />
      <ActivityIndicator color={couleurs.primaire} />
    </View>
  );
}

function Navigation() {
  const { utilisateur, chargement, bienvenueVue } = useAuth();
  const connecte = !!utilisateur;

  useEcouteNotifications(connecte);
  useEffect(() => {
    if (connecte) void activerNotifications();
  }, [connecte]);

  if (chargement) return <Chargement />;

  const role = utilisateur?.role;
  return (
    <>
    <Stack
      screenOptions={{
        headerTintColor: couleurs.primaire,
        headerBackTitle: 'Retour',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: couleurs.fond },
        headerTitleStyle: { fontFamily: polices.titreDemi, color: couleurs.texte },
        contentStyle: { backgroundColor: couleurs.fond },
      }}
    >
      <Stack.Protected guard={connecte}>
        <Stack.Screen name="(onglets)" options={{ headerShown: false }} />
        <Stack.Screen name="sos" options={{ title: 'Alerte secours', presentation: 'modal' }} />
        <Stack.Screen name="signalement/[id]" options={{ title: 'Signalement' }} />
        <Stack.Screen name="conduite" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="points-noirs" options={{ title: 'Points noirs' }} />
        <Stack.Screen name="cause/[id]" options={{ title: 'Point noir' }} />
        <Stack.Screen name="conseils" options={{ title: 'Conseils' }} />
        <Stack.Screen name="recherche" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="lieu" options={{ headerShown: false }} />
        <Stack.Screen name="personnage" options={{ title: 'Mon personnage' }} />
        <Stack.Protected guard={role === 'AUTORITE' || role === 'ADMIN'}>
          <Stack.Screen name="autorite" options={{ title: 'Espace autorités' }} />
          <Stack.Screen name="tableau-de-bord" options={{ title: 'Tableau de bord' }} />
          <Stack.Screen name="gestion-causes" options={{ title: 'Gérer les points noirs' }} />
        </Stack.Protected>
        <Stack.Protected guard={!!utilisateur?.organisation}>
          <Stack.Screen name="partenaire" options={{ title: 'Espace partenaire' }} />
        </Stack.Protected>
        <Stack.Protected guard={role === 'SECOURISTE' || role === 'AUTORITE' || role === 'ADMIN'}>
          <Stack.Screen name="secours" options={{ title: 'Espace secours' }} />
        </Stack.Protected>
      </Stack.Protected>
      <Stack.Protected guard={!connecte && !bienvenueVue}>
        <Stack.Screen name="bienvenue" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!connecte && bienvenueVue}>
        <Stack.Screen name="connexion" options={{ headerShown: false }} />
        <Stack.Screen name="inscription" options={{ title: 'Créer un compte' }} />
      </Stack.Protected>
    </Stack>
    {connecte ? <FeteBadge /> : null}
    </>
  );
}

function BarreEtat() {
  return <StatusBar style={useApparence().mode === 'sombre' ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  const [policesChargees] = useFonts({
    PlusJakartaSans_500Medium,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <FileAttenteProvider>
          <ApparenceProvider>
            <BarreEtat />
            {policesChargees ? <Navigation /> : <Chargement />}
          </ApparenceProvider>
        </FileAttenteProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
