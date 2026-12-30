import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { api } from './api';
import type { Meteo, Point, Situation } from './types';

/** « Temps réel » : l'écran ouvert se remet à jour tout seul chaque minute. */
const INTERVALLE_MS = 60_000;

/** Météo et situation d'un endroit. Une panne de l'une n'empêche pas d'afficher l'autre. */
export function useLieu(point: Point | null) {
  const [meteo, setMeteo] = useState<Meteo | null>(null);
  const [situation, setSituation] = useState<Situation | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);
  const demande = useRef(0);
  const cle = point ? `${point.latitude.toFixed(4)},${point.longitude.toFixed(4)}` : null;
  const cleAffichee = useRef<string | null>(null);

  const charger = useCallback(async () => {
    if (!cle) return;
    const [latitude, longitude] = cle.split(',').map(Number);
    const n = ++demande.current;
    if (cleAffichee.current !== cle) {
      // Autre endroit : ne jamais montrer les informations du précédent
      cleAffichee.current = cle;
      setMeteo(null);
      setSituation(null);
    }
    setChargement(true);
    const [m, s] = await Promise.allSettled([api.meteo({ latitude, longitude }), api.situation({ latitude, longitude })]);
    if (n !== demande.current) return;
    if (m.status === 'fulfilled') setMeteo(m.value);
    if (s.status === 'fulfilled') setSituation(s.value);
    setErreur(s.status === 'rejected' ? (s.reason as Error).message : null);
    setChargement(false);
  }, [cle]);

  useFocusEffect(
    useCallback(() => {
      void charger();
      const minuterie = setInterval(() => void charger(), INTERVALLE_MS);
      return () => clearInterval(minuterie);
    }, [charger]),
  );

  return { meteo, situation, erreur, chargement, recharger: charger };
}
