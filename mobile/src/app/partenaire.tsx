import { useFocusEffect, useRouter } from 'expo-router';
import { HardHat } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Apparition } from '../components/anim';
import { CarteCause } from '../components/CarteCause';
import { Bandeau, Ecran, EtatVide, Segments, Squelette } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { haptique } from '../lib/haptique';
import type { Cause, Intervention, StatutIntervention } from '../lib/types';
import { espace } from '../theme';

type Vue = 'recues' | 'enCours' | 'terminees';
const STATUTS: Record<Vue, StatutIntervention[]> = {
  recues: ['DEMANDEE'],
  enCours: ['EN_COURS'],
  terminees: ['PREUVE_ENVOYEE', 'CLOTUREE'],
};

/** Espace partenaire : les interventions confiées à mon organisation. */
export default function PartenaireEcran() {
  const router = useRouter();
  const { utilisateur } = useAuth();
  const [liste, setListe] = useState<(Intervention & { cause: Cause })[] | null>(null);
  const [vue, setVue] = useState<Vue>('recues');
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      setListe(await api.interventions());
      setErreur(null);
    } catch (e) {
      setErreur((e as Error).message);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );

  const de = (v: Vue) => liste?.filter((i) => STATUTS[v].includes(i.statut)) ?? [];
  const libelle = (v: Vue, t: string) => (v !== 'terminees' && de(v).length ? `${t} ${de(v).length}` : t);
  return (
    <Ecran titre="Interventions" sousTitre={utilisateur?.organisation?.nom} enTeteSysteme onRafraichir={charger}>
      {erreur ? <Bandeau type="erreur" texte={erreur} onPress={charger} /> : null}
      <Segments
        options={[
          { cle: 'recues' as const, libelle: libelle('recues', 'Reçues') },
          { cle: 'enCours' as const, libelle: libelle('enCours', 'En cours') },
          { cle: 'terminees' as const, libelle: 'Terminées' },
        ]}
        valeur={vue}
        onChange={(v) => {
          haptique.selection();
          setVue(v);
        }}
      />
      <View style={{ height: espace.m }} />
      {!liste && !erreur ? [0, 1].map((i) => <Squelette key={i} hauteur={116} />) : null}
      {liste && !de(vue).length ? (
        <EtatVide icone={HardHat} titre="Rien ici pour le moment" texte="Les demandes de la mairie arrivent ici et par notification." />
      ) : null}
      {de(vue).map((i, n) => (
        <Apparition key={`${vue}-${i.id}`} index={n}>
          <CarteCause cause={i.cause} priorite onPress={() => router.push(`/cause/${i.cause.id}`)} />
        </Apparition>
      ))}
    </Ecran>
  );
}
