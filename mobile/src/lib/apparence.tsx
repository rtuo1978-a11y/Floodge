import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, Fragment, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { appliquerMode, type Mode } from '../theme';

/** « auto » suit le réglage du téléphone. */
export type Preference = 'auto' | Mode;
const CLE = 'flowmanage.apparence';

interface ContexteApparence {
  mode: Mode;
  preference: Preference;
  choisir: (p: Preference) => void;
}
const Contexte = createContext<ContexteApparence | null>(null);

export function ApparenceProvider({ children }: { children: ReactNode }) {
  const systeme = useColorScheme();
  const [preference, setPreference] = useState<Preference | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(CLE)
      .then((p) => setPreference(p === 'clair' || p === 'sombre' ? p : 'auto'))
      .catch(() => setPreference('auto'));
  }, []);

  const mode: Mode = preference === 'clair' || preference === 'sombre' ? preference : systeme === 'dark' ? 'sombre' : 'clair';
  // Avant de dessiner les enfants : ils lisent directement `couleurs`
  appliquerMode(mode);

  const valeur = useMemo(
    () => ({
      mode,
      preference: preference ?? 'auto',
      choisir: (p: Preference) => {
        setPreference(p);
        void AsyncStorage.setItem(CLE, p).catch(() => null);
      },
    }),
    [mode, preference],
  );
  if (!preference) return null; // quelques millisecondes : évite un éclair blanc la nuit
  // La clé remonte l'affichage quand le mode change, pour que tout reprenne les nouvelles couleurs
  return (
    <Contexte.Provider value={valeur}>
      <Fragment key={mode}>{children}</Fragment>
    </Contexte.Provider>
  );
}

export function useApparence() {
  const c = useContext(Contexte);
  if (!c) throw new Error('useApparence doit être utilisé dans <ApparenceProvider>');
  return c;
}
