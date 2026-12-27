/**
 * Envoi différé : sans réseau, un signalement est gardé sur le téléphone puis envoyé tout seul.
 * (Le réseau tombe souvent pendant les fortes pluies.)
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Fichiers from 'expo-file-system/legacy';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { api, ErreurApi, type NouvelleCause } from './api';
import { useAuth } from './auth';
import type { NiveauInondation, Point } from './types';

type Inondation = Point & { niveau: NiveauInondation; description?: string };
export type Envoi =
  | { genre: 'inondation'; donnees: Inondation; photo?: Photo }
  | { genre: 'cause'; donnees: Omit<NouvelleCause, 'photoUrl'>; photo: Photo };

interface Photo {
  uri: string;
  type: string;
}
export type EnAttente = Envoi & { cle: string; userId: string; creeLe: string; erreur?: string };

const CLE = 'flowmanage.file-attente';
const INTERVALLE_MS = 30_000;

async function transmettre(e: Envoi) {
  if (e.genre === 'inondation') {
    const photoUrl = e.photo ? (await api.envoyerPhoto(e.photo.uri, e.photo.type)).url : undefined;
    await api.signaler({ ...e.donnees, photoUrl });
  } else {
    const { url } = await api.envoyerPhotoCause(e.photo.uri, e.photo.type);
    await api.signalerCause({ ...e.donnees, photoUrl: url });
  }
}

/** Panne de réseau ou de serveur : on réessaiera. Une donnée refusée (400…) ne passera jamais telle quelle. */
const passager = (e: unknown) => !(e instanceof ErreurApi) || e.status === 0 || e.status === 401 || e.status >= 500;

/** Le téléphone peut vider son cache : on copie la photo dans les documents de l'application. */
async function conserver(photo: Photo, cle: string): Promise<Photo> {
  if (Platform.OS === 'web' || !Fichiers.documentDirectory) return photo;
  const vers = `${Fichiers.documentDirectory}${cle}.${photo.type.split('/')[1] ?? 'jpg'}`;
  await Fichiers.copyAsync({ from: photo.uri, to: vers });
  return { ...photo, uri: vers };
}
async function oublierPhoto(e: EnAttente) {
  if (Platform.OS !== 'web' && e.photo) await Fichiers.deleteAsync(e.photo.uri, { idempotent: true }).catch(() => null);
}

interface ContexteFile {
  enAttente: EnAttente[];
  /** « envoye » tout de suite, ou « differe » s'il n'y a pas de réseau. Lève une erreur si le serveur refuse. */
  envoyer: (e: Envoi) => Promise<'envoye' | 'differe'>;
  retirer: (cle: string) => Promise<void>;
}
const Contexte = createContext<ContexteFile | null>(null);

export function FileAttenteProvider({ children }: { children: ReactNode }) {
  const { utilisateur } = useAuth();
  const userId = utilisateur?.id;
  const [file, setFile] = useState<EnAttente[]>([]);
  const courante = useRef<EnAttente[]>([]);
  const occupee = useRef(false);

  const ecrire = useCallback(async (f: EnAttente[]) => {
    courante.current = f;
    setFile(f);
    await AsyncStorage.setItem(CLE, JSON.stringify(f));
  }, []);

  const vider = useCallback(async () => {
    if (occupee.current || !userId) return;
    occupee.current = true;
    try {
      for (const e of courante.current.filter((x) => x.userId === userId && !x.erreur)) {
        try {
          await transmettre(e);
          await ecrire(courante.current.filter((x) => x.cle !== e.cle));
          await oublierPhoto(e);
        } catch (err) {
          if (passager(err)) break; // toujours pas de réseau : inutile d'essayer les suivants
          await ecrire(courante.current.map((x) => (x.cle === e.cle ? { ...x, erreur: (err as Error).message } : x)));
        }
      }
    } finally {
      occupee.current = false;
    }
  }, [userId, ecrire]);

  useEffect(() => {
    if (!userId) return;
    let actif = true;
    AsyncStorage.getItem(CLE)
      .then((s) => {
        if (!actif) return;
        courante.current = s ? (JSON.parse(s) as EnAttente[]) : [];
        setFile(courante.current);
        return vider();
      })
      .catch(() => null);
    const minuterie = setInterval(() => void vider(), INTERVALLE_MS);
    const retour = AppState.addEventListener('change', (etat) => etat === 'active' && void vider());
    return () => {
      actif = false;
      clearInterval(minuterie);
      retour.remove();
    };
  }, [userId, vider]);

  const valeur = useMemo<ContexteFile>(
    () => ({
      enAttente: file.filter((e) => e.userId === userId),
      envoyer: async (e) => {
        try {
          await transmettre(e);
          return 'envoye';
        } catch (err) {
          if (!passager(err) || !userId) throw err;
          const cle = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          const garde = e.photo ? ({ ...e, photo: await conserver(e.photo, cle) } as Envoi) : e;
          await ecrire([...courante.current, { ...garde, cle, userId, creeLe: new Date().toISOString() }]);
          return 'differe';
        }
      },
      retirer: async (cle) => {
        const e = courante.current.find((x) => x.cle === cle);
        await ecrire(courante.current.filter((x) => x.cle !== cle));
        if (e) await oublierPhoto(e);
      },
    }),
    [file, userId, ecrire],
  );
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useFileAttente() {
  const c = useContext(Contexte);
  if (!c) throw new Error('useFileAttente doit être utilisé dans <FileAttenteProvider>');
  return c;
}
