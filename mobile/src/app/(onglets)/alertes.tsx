import { useFocusEffect } from 'expo-router';
import { BellOff, Clock, MapPin, Pause, Volume2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Apparition } from '../../components/anim';
import { Vigilances } from '../../components/Situation';
import { Bandeau, Bouton, Carte, Ecran, EtatVide, PastilleNiveau, Segments, Squelette, styles, Texte } from '../../components/ui';
import { haptique } from '../../lib/haptique';
import { api } from '../../lib/api';
import { distance, ilYa, NIVEAUX_ALERTE, ORDRE_ALERTES } from '../../lib/format';
import { ABIDJAN, positionActuelle, positionConnue } from '../../lib/position';
import type { Alerte, NiveauAlerte, Situation } from '../../lib/types';
import { arreterLecture, lire, texteAlerte } from '../../lib/voix';
import { couleurs, espace } from '../../theme';

/** Fréquence de vérification des nouvelles alertes quand l'écran est ouvert (en plus des notifications push). */
const INTERVALLE_MS = 60_000;

export default function AlertesEcran() {
  const [alertes, setAlertes] = useState<Alerte[] | null>(null);
  const [ici, setIci] = useState<Situation | null>(null); // pour les vigilances de la SODEXAM
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enLecture, setEnLecture] = useState<string | null>(null);
  const dejaVues = useRef<Set<string> | null>(null);
  const [filtre, setFiltre] = useState<'TOUTES' | NiveauAlerte>('TOUTES');

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    void api.situation(positionConnue() ?? ABIDJAN).then(setIci, () => undefined);
    try {
      const liste = await api.alertes(positionConnue() ?? undefined);
      setAlertes(liste);

      // Nouvelle alerte DANGER depuis le dernier chargement → lecture vocale automatique
      if (dejaVues.current) {
        const nouvelle = liste.find((a) => a.niveau === 'DANGER' && !dejaVues.current!.has(a.id));
        if (nouvelle) void lire(texteAlerte(nouvelle));
      }
      dejaVues.current = new Set(liste.map((a) => a.id));
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void charger();
      // Les alertes n'attendent pas le GPS : elles sont triées par distance dès qu'il répond
      const localiser = () => positionActuelle().catch(() => null);
      void localiser().then((p) => p && charger());
      const minuterie = setInterval(() => {
        void charger();
        void localiser();
      }, INTERVALLE_MS);
      return () => clearInterval(minuterie);
    }, [charger]),
  );

  useEffect(() => () => void arreterLecture(), []);

  async function basculerLecture(a: Alerte) {
    haptique.selection();
    if (enLecture === a.id) {
      await arreterLecture();
      setEnLecture(null);
    } else {
      setEnLecture(a.id);
      await lire(texteAlerte(a));
    }
  }

  const nbVigilances = ici?.sodexam.vigilances.length ?? 0;
  const nbDanger = alertes?.filter((a) => a.niveau === 'DANGER').length ?? 0;
  const compte = (n: NiveauAlerte) => alertes?.filter((a) => a.niveau === n).length ?? 0;
  // Les plus graves d'abord ; à gravité égale, l'ordre du serveur (distance) est conservé
  const visibles = alertes
    ?.filter((a) => filtre === 'TOUTES' || a.niveau === filtre)
    .sort((x, y) => ORDRE_ALERTES.indexOf(x.niveau) - ORDRE_ALERTES.indexOf(y.niveau));

  return (
    <Ecran
      titre="Alertes"
      sousTitre={
        alertes
          ? alertes.length
            ? `${alertes.length} en cours${nbDanger ? ` · ${nbDanger} danger` : ''}`
            : nbVigilances
              ? 'Une vigilance météo est en cours'
              : 'Mises à jour chaque minute'
          : 'Chargement…'
      }
      onRafraichir={charger}
      rafraichissement={chargement && !!alertes}
    >
      {erreur ? <Bandeau type="erreur" texte={erreur} /> : null}
      {alertes?.length ? (
        <View style={{ marginBottom: espace.m }}>
          <Segments
            options={[
              { cle: 'TOUTES' as const, libelle: 'Toutes' },
              { cle: 'DANGER' as const, libelle: `Danger${compte('DANGER') ? ' ' + compte('DANGER') : ''}` },
              { cle: 'RISQUE' as const, libelle: 'Risque' },
              { cle: 'VIGILANCE' as const, libelle: 'Vigilance' },
            ]}
            valeur={filtre}
            onChange={(v) => {
              haptique.selection();
              setFiltre(v);
            }}
          />
        </View>
      ) : null}
      {!alertes && !erreur ? (
        <>
          <Squelette hauteur={180} />
          <Squelette hauteur={150} />
        </>
      ) : null}
      {nbVigilances ? <View style={{ gap: espace.sm, marginBottom: espace.m }}>{ici ? <Vigilances s={ici} /> : null}</View> : null}
      {alertes && !alertes.length && !nbVigilances ? (
        <EtatVide
          icone={BellOff}
          titre="Aucune alerte en cours"
          texte="Vous serez prévenu ici, et par notification si vous les avez acceptées."
        />
      ) : null}

      {alertes?.length && !visibles?.length ? <EtatVide icone={BellOff} titre="Aucune alerte de ce niveau" /> : null}

      {visibles?.map((a, i) => {
        const n = NIVEAUX_ALERTE[a.niveau];
        const lecture = enLecture === a.id;
        return (
          <Apparition key={a.id} index={i}>
            <Carte accent={n.couleur} style={{ paddingLeft: espace.m }}>
              <View style={styles.entre}>
                <PastilleNiveau s={n} />
                <View style={styles.ligne}>
                  <Clock size={14} color={couleurs.texteSecondaire} />
                  <Texte variante="petit" couleur={couleurs.texteSecondaire}>
                    {a.publieeLe ? ilYa(a.publieeLe) : ''}
                  </Texte>
                </View>
              </View>
              <Texte variante="titre3" style={{ marginTop: espace.sm }}>
                {a.titre}
              </Texte>
              <Texte variante="corps" style={{ marginTop: espace.xs }}>
                {a.message}
              </Texte>
              {a.zone || a.commune || a.distanceKm != null ? (
                <View style={[styles.ligne, { marginTop: espace.sm }]}>
                  <MapPin size={16} color={couleurs.texteSecondaire} />
                  <Texte variante="petit" couleur={couleurs.texteSecondaire} style={{ flex: 1 }}>
                    {[a.zone?.nom, a.commune, distance(a.distanceKm)].filter(Boolean).join(' · ')}
                  </Texte>
                </View>
              ) : null}
              <Bouton
                variante={lecture ? 'primaire' : 'secondaire'}
                icone={lecture ? Pause : Volume2}
                libelle={lecture ? 'Arrêter la lecture' : 'Écouter l’alerte'}
                onPress={() => basculerLecture(a)}
                petit
                style={{ marginTop: espace.sm }}
              />
            </Carte>
          </Apparition>
        );
      })}
    </Ecran>
  );
}
