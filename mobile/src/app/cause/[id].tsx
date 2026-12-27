import { useLocalSearchParams } from 'expo-router';
import { CircleCheck, Clock, MapPin, Navigation, Recycle, Send, Sparkles, TriangleExclamationPoint, Undo2, User, X } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { Apparition } from '../../components/anim';
import { AvantApres } from '../../components/AvantApres';
import { ActionsPartenaire } from '../../components/ActionsPartenaire';
import { Bandeau, Bouton, Carte, Champ, Ecran, EnTeteSection, LigneListe, PastilleNiveau, Segments, Squelette, styles as ui, Texte } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ilYa, lieuCause, nombre, PRIORITES, STATUTS_CAUSE, TYPES_CAUSE, TYPES_ORGANISATION } from '../../lib/format';
import { haptique } from '../../lib/haptique';
import type { CauseDetail, Organisation, PrioriteCause } from '../../lib/types';
import { couleurs, espace, rayon, selonMode } from '../../theme';

/** Dossier d'un point noir : photo, avancement, et les actions permises à celui qui regarde. */
export default function CauseEcran() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { utilisateur } = useAuth();
  const [c, setC] = useState<CauseDetail | null>(null);
  const [message, setMessage] = useState<{ type: 'erreur' | 'succes'; texte: string } | null>(null);
  const [action, setAction] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      setC(await api.cause(id));
    } catch (e) {
      setMessage({ type: 'erreur', texte: (e as Error).message });
    }
  }, [id]);
  useEffect(() => {
    void charger();
  }, [charger]);

  /** Lance une action, affiche le résultat, puis recharge le dossier. */
  async function agir(cle: string, fn: () => Promise<unknown>, texte: string) {
    setAction(cle);
    setMessage(null);
    try {
      await fn();
      haptique.succes();
      setMessage({ type: 'succes', texte });
    } catch (e) {
      haptique.erreur();
      setMessage({ type: 'erreur', texte: (e as Error).message });
    } finally {
      await charger();
      setAction(null);
    }
  }

  if (!c) return <Ecran enTeteSysteme>{message ? <Bandeau type="erreur" texte={message.texte} /> : <Squelette hauteur={320} />}</Ecran>;

  const t = TYPES_CAUSE[c.type];
  const gestion = utilisateur?.role === 'AUTORITE' || utilisateur?.role === 'ADMIN';
  const derniere = c.interventions[0];
  const preuve = c.interventions.find((i) => i.preuvePhotoUrl)?.preuvePhotoUrl;
  const monIntervention =
    derniere && utilisateur?.organisation?.id === derniere.organisation.id && ['DEMANDEE', 'EN_COURS'].includes(derniere.statut) ? derniere : null;

  return (
    <Ecran enTeteSysteme onRafraichir={charger}>
      {message ? <Bandeau type={message.type} icone={message.type === 'succes' ? CircleCheck : undefined} texte={message.texte} /> : null}

      {preuve ? (
        <AvantApres avant={c.photoUrl} apres={preuve} />
      ) : (
        <Image source={{ uri: c.photoUrl }} style={styles.photo} accessibilityLabel={`Photo : ${t.libelle}`} />
      )}

      <View style={{ marginTop: espace.m }}>
        <Texte variante="titre1" accessibilityRole="header">
          {t.libelle}
        </Texte>
        <View style={[ui.ligne, { flexWrap: 'wrap', marginTop: espace.s }]}>
          <PastilleNiveau s={STATUTS_CAUSE[c.statut]} />
          <PastilleNiveau s={PRIORITES[c.priorite]} libelle={`Priorité ${PRIORITES[c.priorite].libelle.toLowerCase()}`} />
        </View>
        {c.description ? <Texte style={{ marginTop: espace.sm }}>{c.description}</Texte> : null}
        <View style={{ marginTop: espace.sm, gap: espace.xs }}>
          <Info icone={MapPin} texte={lieuCause(c)} />
          <Info icone={Clock} texte={`Signalé ${ilYa(c.createdAt)}`} />
          {c.auteur ? <Info icone={User} texte={`Par ${c.auteur.nom} (visible par les autorités seulement)`} /> : null}
        </View>
        <Bouton
          libelle="Itinéraire"
          icone={Navigation}
          variante="contour"
          petit
          style={{ marginTop: espace.s }}
          onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`)}
        />
      </View>

      {c.motifRejet ? <Bandeau type="info" titre="Pourquoi il n'a pas été retenu" texte={c.motifRejet} /> : null}

      {gestion && c.analyseIa ? <AvisIa c={c} /> : null}
      {gestion && c.statut === 'A_VERIFIER' ? <Moderation c={c} action={action} agir={agir} /> : null}
      {gestion && c.statut === 'VALIDE' ? <Affectation c={c} action={action} agir={agir} /> : null}
      {gestion && derniere?.statut === 'PREUVE_ENVOYEE' ? <Cloture c={c} action={action} agir={agir} /> : null}
      {monIntervention ? <ActionsPartenaire intervention={monIntervention} apres={charger} /> : null}

      {derniere && (derniere.commentaire || derniere.plastiqueKg) ? (
        <>
          <EnTeteSection titre={`Compte rendu de ${derniere.organisation.nom}`} />
          <Carte>
            {derniere.commentaire ? <Texte>{derniere.commentaire}</Texte> : null}
            {derniere.plastiqueKg ? (
              <View style={[ui.ligne, { marginTop: derniere.commentaire ? espace.sm : 0 }]}>
                <Recycle size={20} color={couleurs.secondaire} />
                <Texte variante="corpsGras" couleur={couleurs.secondaire}>
                  {nombre(derniere.plastiqueKg)} kg de plastique collectés
                  {derniere.recetteFcfa ? `, revendus ${nombre(derniere.recetteFcfa)} FCFA` : ''}
                </Texte>
              </View>
            ) : null}
          </Carte>
        </>
      ) : null}

      <EnTeteSection titre="Avancement" />
      <Frise c={c} />
    </Ecran>
  );
}

function Info({ icone: Icone, texte }: { icone: typeof MapPin; texte: string }) {
  return (
    <View style={ui.ligne}>
      <Icone size={18} color={couleurs.texteSecondaire} />
      <Texte couleur={couleurs.texteSecondaire} style={{ flex: 1 }}>
        {texte}
      </Texte>
    </View>
  );
}

/** Historique réel, puis les étapes qui restent (en gris). */
function Frise({ c }: { c: CauseDetail }) {
  const suite = { A_VERIFIER: 0, VALIDE: 1, TRANSMIS: 2, EN_COURS: 3, TRAITE: 4, REJETE: 4 }[c.statut];
  const aVenir = ['Vérification', 'Transmission à un partenaire', 'Intervention', 'Clôture par la mairie'].slice(suite);
  const lignes = [
    ...c.evenements.map((e) => ({ cle: e.id, texte: e.libelle, date: ilYa(e.createdAt), s: STATUTS_CAUSE[e.statut] })),
    ...aVenir.map((texte) => ({ cle: texte, texte, date: null, s: null })),
  ];
  return (
    <Carte>
      {lignes.map((l, i) => (
        <Apparition key={l.cle} index={i}>
          <View style={styles.etape} accessible accessibilityLabel={l.date ? `${l.texte}, ${l.date}` : `À venir : ${l.texte}`}>
            <View style={{ alignItems: 'center' }}>
              <View style={[styles.rond, l.s ? { backgroundColor: l.s.couleur, borderColor: l.s.couleur } : null]}>
                {l.s ? <l.s.icone size={16} color={couleurs.surAplat} strokeWidth={2.4} /> : null}
              </View>
              {i < lignes.length - 1 ? <View style={[styles.lien, { backgroundColor: lignes[i + 1].s ? couleurs.primaire : couleurs.bordure }]} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: espace.m, paddingTop: espace.xs }}>
              <Texte variante={l.s ? 'corpsGras' : 'corps'} couleur={l.s ? couleurs.texte : couleurs.texteDesactive}>
                {l.texte}
              </Texte>
              {l.date ? (
                <Texte variante="petit" couleur={couleurs.texteSecondaire}>
                  {l.date}
                </Texte>
              ) : null}
            </View>
          </View>
        </Apparition>
      ))}
    </Carte>
  );
}

function AvisIa({ c }: { c: CauseDetail }) {
  const a = c.analyseIa!;
  const lue = a.confiance > 0;
  return (
    <Carte style={{ backgroundColor: couleurs.primaireTresDoux, marginTop: espace.m }}>
      <View style={ui.ligne}>
        <Sparkles size={20} color={couleurs.primaire} />
        <Texte variante="titre3">Avis de l'IA</Texte>
      </View>
      <Texte style={{ marginTop: espace.s }}>{a.resume}</Texte>
      {lue ? (
        <Texte variante="petit" couleur={couleurs.texteSecondaire} style={{ marginTop: espace.xs }}>
          {a.causeVisible ? `Reconnaît : ${TYPES_CAUSE[a.typeEstime].libelle.toLowerCase()}` : 'Ne voit pas le problème annoncé'}, sûre à{' '}
          {Math.round(a.confiance * 100)} %. Priorité suggérée : {PRIORITES[a.prioriteSuggeree].libelle.toLowerCase()}.
        </Texte>
      ) : null}
      {a.personneIdentifiable ? (
        <View style={[ui.ligne, { marginTop: espace.s }]}>
          <TriangleExclamationPoint size={18} color={couleurs.risque} />
          <Texte variante="petitGras" couleur={couleurs.risque} style={{ flex: 1 }}>
            Un visage ou une plaque semble reconnaissable. Vérifiez avant de rendre la photo publique.
          </Texte>
        </View>
      ) : null}
    </Carte>
  );
}

interface PropsAction {
  c: CauseDetail;
  action: string | null;
  agir: (cle: string, fn: () => Promise<unknown>, texte: string) => Promise<void>;
}

function Moderation({ c, action, agir }: PropsAction) {
  const [priorite, setPriorite] = useState<PrioriteCause>(c.priorite);
  const [rejet, setRejet] = useState(false);
  const [motif, setMotif] = useState('');
  return (
    <>
      <EnTeteSection titre="Vérifier ce signalement" />
      <Carte>
        {rejet ? (
          <>
            <Champ libelle="Motif, envoyé au citoyen" value={motif} onChangeText={setMotif} maxLength={300} placeholder="Ex. : la photo est trop floue" />
            <Bouton
              libelle="Confirmer le rejet"
              icone={X}
              chargement={action === 'rejeter'}
              desactive={motif.trim().length < 3}
              onPress={() => agir('rejeter', () => api.modererCause(c.id, { decision: 'REJETE', motif: motif.trim() }), 'Signalement rejeté, le citoyen est prévenu.')}
            />
            <Bouton libelle="Annuler" variante="fantome" petit onPress={() => setRejet(false)} />
          </>
        ) : (
          <>
            <Texte variante="corpsGras" style={{ marginBottom: espace.s }}>
              Priorité
            </Texte>
            <Segments
              options={(Object.keys(PRIORITES) as PrioriteCause[]).map((cle) => ({ cle, libelle: PRIORITES[cle].libelle }))}
              valeur={priorite}
              onChange={setPriorite}
            />
            <Bouton
              libelle="Valider et publier"
              icone={CircleCheck}
              style={{ marginTop: espace.m }}
              chargement={action === 'valider'}
              onPress={() => agir('valider', () => api.modererCause(c.id, { decision: 'VALIDE', priorite }), 'Point noir visible sur la carte.')}
            />
            <Bouton libelle="Rejeter" icone={X} variante="contour" onPress={() => setRejet(true)} />
          </>
        )}
      </Carte>
    </>
  );
}

function Affectation({ c, action, agir }: PropsAction) {
  const [organisations, setOrganisations] = useState<Organisation[] | null>(null);
  const [consigne, setConsigne] = useState('');
  useEffect(() => {
    api
      .organisations()
      .then((o) => setOrganisations(o.filter((x) => x.actif)))
      .catch(() => setOrganisations([]));
  }, []);
  return (
    <>
      <EnTeteSection titre="À qui confier l'intervention ?" />
      <Champ libelle="Consigne (facultatif)" value={consigne} onChangeText={setConsigne} maxLength={500} placeholder="Ex. : avant vendredi, prévoir un camion" />
      {!organisations ? <Squelette hauteur={72} /> : null}
      {organisations?.map((o) => {
        const type = TYPES_ORGANISATION[o.type];
        return (
          <Carte key={o.id} style={{ padding: 0 }}>
            <LigneListe
              icone={type.icone}
              titre={o.nom}
              sousTitre={o.commune ? `${type.libelle}, ${o.commune}` : type.libelle}
              droite={<Send size={20} color={action ? couleurs.texteDesactive : couleurs.primaire} />}
              onPress={() =>
                action
                  ? undefined
                  : agir(o.id, () => api.transmettreCause(c.id, { organisationId: o.id, consigne: consigne.trim() || undefined }), `Demande envoyée à ${o.nom}.`)
              }
            />
          </Carte>
        );
      })}
      {organisations && !organisations.length ? <Bandeau type="info" texte="Aucun partenaire actif. Un administrateur doit d'abord en ajouter un." /> : null}
    </>
  );
}

function Cloture({ c, action, agir }: PropsAction) {
  const [complement, setComplement] = useState(false);
  const [motif, setMotif] = useState('');
  const i = c.interventions[0];
  return (
    <>
      <EnTeteSection titre="Preuve reçue" />
      <Carte>
        {complement ? (
          <>
            <Champ libelle="Que manque-t-il ?" value={motif} onChangeText={setMotif} maxLength={300} placeholder="Ex. : une photo de tout le caniveau" />
            <Bouton
              libelle="Envoyer la demande"
              icone={Send}
              chargement={action === 'renvoyer'}
              desactive={motif.trim().length < 3}
              onPress={() => agir('renvoyer', () => api.renvoyerIntervention(i.id, motif.trim()), 'Le partenaire est prévenu.')}
            />
            <Bouton libelle="Annuler" variante="fantome" petit onPress={() => setComplement(false)} />
          </>
        ) : (
          <>
            <Texte>{i.preuvePhotoUrl ? 'Comparez les photos avant et après, puis clôturez.' : 'Le partenaire a envoyé un commentaire, sans photo.'}</Texte>
            <Bouton
              libelle="Clôturer le dossier"
              icone={CircleCheck}
              style={{ marginTop: espace.sm }}
              chargement={action === 'cloturer'}
              onPress={() => agir('cloturer', () => api.cloturerCause(c.id), 'Dossier clôturé, le citoyen est remercié.')}
            />
            <Bouton libelle="Demander un complément" icone={Undo2} variante="contour" onPress={() => setComplement(true)} />
          </>
        )}
      </Carte>
    </>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    photo: { width: '100%', height: 240, borderRadius: rayon.l, backgroundColor: couleurs.surfaceAlt },
    etape: { flexDirection: 'row', gap: espace.sm },
    rond: {
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 2,
      borderColor: couleurs.bordureForte,
      backgroundColor: couleurs.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    lien: { flex: 1, width: 3, minHeight: 16 },
  }),
);
