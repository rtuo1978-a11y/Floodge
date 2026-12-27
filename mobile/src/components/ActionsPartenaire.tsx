import { Camera, Construction, Send, X } from 'lucide-react-native';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { api } from '../lib/api';
import { haptique } from '../lib/haptique';
import { choisirPhoto, type PhotoChoisie } from '../lib/photo';
import type { Intervention } from '../lib/types';
import { couleurs, espace, rayon, selonMode } from '../theme';
import { Bandeau, Bouton, Carte, Champ, EnTeteSection, Texte } from './ui';

/** « 12,5 » → 12.5 ; vide ou invalide → undefined */
const lireNombre = (t: string) => {
  const n = Number(t.replace(/\s/g, '').replace(',', '.'));
  return t.trim() && Number.isFinite(n) && n >= 0 ? n : undefined;
};

/** Côté partenaire : démarrer, refuser, ou prouver le travail fait. */
export function ActionsPartenaire({ intervention: i, apres }: { intervention: Intervention; apres: () => Promise<void> }) {
  const [refus, setRefus] = useState(false);
  const [motif, setMotif] = useState('');
  const [photo, setPhoto] = useState<PhotoChoisie | null>(null);
  const [commentaire, setCommentaire] = useState('');
  const [kg, setKg] = useState('');
  const [recette, setRecette] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function agir(fn: () => Promise<unknown>) {
    setEnCours(true);
    setErreur(null);
    try {
      await fn();
      haptique.succes();
      await apres();
    } catch (e) {
      haptique.erreur();
      setErreur((e as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  const plastiqueKg = lireNombre(kg);
  const recetteFcfa = lireNombre(recette);
  const saisieInvalide = (!!kg.trim() && plastiqueKg === undefined) || (!!recette.trim() && recetteFcfa === undefined);

  return (
    <>
      <EnTeteSection titre={i.statut === 'DEMANDEE' ? 'Intervention demandée' : 'Prouver le travail fait'} />
      {i.consigne ? <Bandeau type="info" titre="Consigne de la mairie" texte={i.consigne} /> : null}
      {erreur ? <Bandeau type="erreur" texte={erreur} /> : null}
      <Carte>
        {refus ? (
          <>
            <Champ libelle="Pourquoi ?" value={motif} onChangeText={setMotif} maxLength={300} placeholder="Ex. : pas de camion disponible" />
            <Bouton
              libelle="Confirmer le refus"
              icone={X}
              chargement={enCours}
              desactive={motif.trim().length < 3}
              onPress={() => agir(() => api.refuserIntervention(i.id, motif.trim()))}
            />
            <Bouton libelle="Annuler" variante="fantome" petit onPress={() => setRefus(false)} />
          </>
        ) : i.statut === 'DEMANDEE' ? (
          <>
            <Bouton libelle="Commencer l'intervention" icone={Construction} chargement={enCours} onPress={() => agir(() => api.commencerIntervention(i.id))} />
            <Bouton libelle="Refuser" icone={X} variante="contour" onPress={() => setRefus(true)} />
          </>
        ) : (
          <>
            {photo ? <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityLabel="Photo après intervention" /> : null}
            <Bouton
              libelle={photo ? 'Reprendre la photo' : 'Photo après intervention'}
              icone={Camera}
              variante="secondaire"
              onPress={() =>
                choisirPhoto('camera')
                  .then((p) => p && setPhoto(p))
                  .catch((e: Error) => setErreur(e.message))
              }
            />
            <View style={{ height: espace.s }} />
            <Champ libelle="Commentaire" value={commentaire} onChangeText={setCommentaire} maxLength={1000} placeholder="Ex. : caniveau dégagé sur 30 mètres" />
            <Champ libelle="Plastique collecté, en kg (facultatif)" value={kg} onChangeText={setKg} keyboardType="decimal-pad" placeholder="Ex. : 45" />
            <Champ libelle="Montant de la revente, en FCFA (facultatif)" value={recette} onChangeText={setRecette} keyboardType="number-pad" />
            {saisieInvalide ? (
              <Texte variante="petit" couleur={couleurs.erreur}>
                Écrivez seulement des chiffres pour le poids et le montant.
              </Texte>
            ) : null}
            <Bouton
              libelle="Envoyer la preuve"
              icone={Send}
              chargement={enCours}
              desactive={saisieInvalide || (!photo && commentaire.trim().length < 3)}
              onPress={() =>
                agir(async () => {
                  const photoUrl = photo ? (await api.envoyerPhotoCause(photo.uri, photo.type)).url : undefined;
                  await api.prouverIntervention(i.id, {
                    photoUrl,
                    commentaire: commentaire.trim().length >= 3 ? commentaire.trim() : undefined,
                    plastiqueKg,
                    recetteFcfa: recetteFcfa === undefined ? undefined : Math.round(recetteFcfa),
                  });
                })
              }
            />
            <Bouton libelle="Je ne peux pas terminer" variante="fantome" petit onPress={() => setRefus(true)} />
          </>
        )}
      </Carte>
    </>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    photo: { width: '100%', height: 200, borderRadius: rayon.m, marginBottom: espace.s },
  }),
);
