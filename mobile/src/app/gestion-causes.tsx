import { useFocusEffect, useRouter } from 'expo-router';
import { CircleCheck } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Apparition } from '../components/anim';
import { CarteCause } from '../components/CarteCause';
import { Bandeau, Ecran, EtatVide, Segments, Squelette } from '../components/ui';
import { api } from '../lib/api';
import { haptique } from '../lib/haptique';
import type { Cause, Intervention } from '../lib/types';
import { espace } from '../theme';

type Dossier = Cause & { interventions: Intervention[] };
type File = 'verifier' | 'affecter' | 'suivre' | 'cloturer';

/** Dans quelle pile ranger un dossier : ce que l'autorité doit faire ensuite. */
function pile(c: Dossier): File | null {
  if (c.statut === 'A_VERIFIER') return 'verifier';
  if (c.statut === 'VALIDE') return 'affecter';
  if (c.statut === 'TRANSMIS') return 'suivre';
  if (c.statut === 'EN_COURS') return c.interventions[0]?.statut === 'PREUVE_ENVOYEE' ? 'cloturer' : 'suivre';
  return null;
}
const PILES: { cle: File; libelle: string; vide: string }[] = [
  { cle: 'verifier', libelle: 'Vérifier', vide: 'Tout est vérifié' },
  { cle: 'affecter', libelle: 'Affecter', vide: 'Tout est confié à un partenaire' },
  { cle: 'suivre', libelle: 'En cours', vide: 'Aucune intervention en cours' },
  { cle: 'cloturer', libelle: 'Clôturer', vide: 'Aucune preuve à contrôler' },
];

export default function GestionCausesEcran() {
  const router = useRouter();
  const [causes, setCauses] = useState<Dossier[] | null>(null);
  const [vue, setVue] = useState<File>('verifier');
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      setCauses(await api.causesGestion());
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

  const liste = causes?.filter((c) => pile(c) === vue) ?? [];
  return (
    <Ecran enTeteSysteme onRafraichir={charger}>
      {erreur ? <Bandeau type="erreur" texte={erreur} onPress={charger} /> : null}
      <Segments
        options={PILES.map((p) => {
          const n = causes?.filter((c) => pile(c) === p.cle).length;
          return { cle: p.cle, libelle: n ? `${p.libelle} ${n}` : p.libelle };
        })}
        valeur={vue}
        onChange={(v) => {
          haptique.selection();
          setVue(v);
        }}
      />
      <View style={{ height: espace.m }} />
      {!causes && !erreur ? [0, 1, 2].map((i) => <Squelette key={i} hauteur={116} />) : null}
      {causes && !liste.length ? <EtatVide icone={CircleCheck} titre={PILES.find((p) => p.cle === vue)!.vide} /> : null}
      {liste.map((c, i) => (
        <Apparition key={`${vue}-${c.id}`} index={i}>
          <CarteCause cause={c} priorite onPress={() => router.push(`/cause/${c.id}`)} />
        </Apparition>
      ))}
    </Ecran>
  );
}
