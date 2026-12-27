import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CircleCheck,
  CloudOff,
  Construction,
  ImagePlus,
  Map,
  MapPin,
  RefreshCw,
  Send,
  Siren,
  Trash2,
  WavesHorizontal,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Apparition, BarreProgression, Rebond } from '../../components/anim';
import { SceneEau, Vagues } from '../../components/Eau';
import { Bandeau, Bouton, BoutonIcone, Carte, Champ, Ecran, Texte } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useFileAttente } from '../../lib/fileAttente';
import { aplat, NIVEAUX_INONDATION, TYPES_CAUSE } from '../../lib/format';
import { haptique } from '../../lib/haptique';
import { choisirPhoto, type PhotoChoisie } from '../../lib/photo';
import { styleCarte } from '../../lib/styleCarte';
import { ABIDJAN, positionActuelle } from '../../lib/position';
import type { NiveauInondation, Point, TypeCause } from '../../lib/types';
import { couleurs, espace, ombre, rayon, selonMode } from '../../theme';

type Genre = 'inondation' | 'cause';
const NB_ETAPES = 3;

/** Signaler en 3 étapes : photo, lieu, gravité (ou type de point noir). Objectif : moins de 30 secondes. */
export default function SignalerEcran() {
  const router = useRouter();
  const { rafraichir } = useAuth();
  const { enAttente, envoyer: envoyerOuGarder, retirer } = useFileAttente();

  const [genre, setGenre] = useState<Genre | null>(null);
  const [etape, setEtape] = useState(1);
  const [photo, setPhoto] = useState<PhotoChoisie | null>(null);
  const [position, setPosition] = useState<Point | null>(null);
  const [recherche, setRecherche] = useState(true);
  const [commune, setCommune] = useState('');
  const [quartier, setQuartier] = useState('');
  const [niveau, setNiveau] = useState<NiveauInondation | null>(null);
  const [type, setType] = useState<TypeCause | null>(null);
  const [description, setDescription] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<{ genre: Genre; mode: 'envoye' | 'differe'; danger: boolean } | null>(null);
  const communeSaisie = useRef(false);

  async function placer(p: Point | null) {
    setPosition(p);
    if (!p || communeSaisie.current) return;
    const lieu = await api.localiser(p).catch(() => null);
    if (lieu?.commune && !communeSaisie.current) setCommune(lieu.commune);
  }
  async function localiser() {
    setRecherche(true);
    await placer(await positionActuelle().catch(() => null));
    setRecherche(false);
  }
  // La position se cherche dès l'ouverture : elle est prête quand on arrive à l'étape 2
  useEffect(() => {
    void localiser();
  }, []);

  function recommencer() {
    setGenre(null);
    setEtape(1);
    setPhoto(null);
    setNiveau(null);
    setType(null);
    setDescription('');
    setQuartier('');
    setErreur(null);
    setResultat(null);
    communeSaisie.current = false;
    void localiser();
  }

  async function prendrePhoto(source: 'camera' | 'galerie') {
    setErreur(null);
    try {
      const p = await choisirPhoto(source);
      if (!p) return;
      haptique.appui();
      setPhoto(p);
      setEtape(2);
    } catch (e) {
      setErreur((e as Error).message);
    }
  }

  async function envoyer() {
    if (!position) return;
    setEnvoi(true);
    setErreur(null);
    const texte = description.trim() || undefined;
    try {
      const mode =
        genre === 'cause'
          ? await envoyerOuGarder({
              genre: 'cause',
              photo: photo!,
              donnees: { ...position, type: type!, description: texte, commune: commune.trim() || undefined, quartier: quartier.trim() || undefined },
            })
          : await envoyerOuGarder({
              genre: 'inondation',
              photo: photo ?? undefined,
              donnees: { ...position, niveau: niveau!, description: texte },
            });
      haptique.succes();
      setResultat({ genre: genre!, mode, danger: niveau === 'ELEVE' });
      if (mode === 'envoye') void rafraichir().catch(() => null); // points et badges
    } catch (e) {
      haptique.erreur();
      setErreur((e as Error).message);
    } finally {
      setEnvoi(false);
    }
  }

  // ---------- Confirmation ----------
  if (resultat) {
    const differe = resultat.mode === 'differe';
    return (
      <Ecran>
        <Apparition>
          <View style={styles.merci} accessibilityLiveRegion="assertive">
            <Rebond>
              <View style={[styles.rondMerci, { backgroundColor: differe ? couleurs.primaireFonce : couleurs.succes }]}>
                {differe ? <CloudOff size={48} color={couleurs.surAplat} /> : <CircleCheck size={52} color={couleurs.surAplat} strokeWidth={2.2} />}
              </View>
            </Rebond>
            <Texte variante="titre1" style={{ textAlign: 'center', marginTop: espace.l }}>
              {differe ? 'Gardé sur votre téléphone' : 'Signalement envoyé'}
            </Texte>
            <Texte variante="corps" couleur={couleurs.texteSecondaire} style={{ textAlign: 'center', marginTop: espace.s }}>
              {differe
                ? 'Pas de réseau : il partira tout seul dès que la connexion revient.'
                : resultat.genre === 'cause'
                  ? 'Notre équipe le vérifie, puis la mairie ou un partenaire intervient. Votre nom reste privé.'
                  : 'Merci. Vos voisins le voient déjà sur la carte.'}
            </Texte>
          </View>
        </Apparition>
        {resultat.danger ? (
          <Bouton libelle="Quelqu'un est en danger : SOS" icone={Siren} variante="danger" onPress={() => router.push('/sos')} />
        ) : null}
        {!differe && resultat.genre === 'cause' ? (
          <Bouton libelle="Suivre mon signalement" icone={Construction} onPress={() => (recommencer(), router.push('/points-noirs'))} />
        ) : (
          <Bouton libelle="Voir la carte" icone={Map} onPress={() => (recommencer(), router.push('/'))} />
        )}
        <Bouton libelle="Faire un autre signalement" variante="contour" onPress={recommencer} />
      </Ecran>
    );
  }

  // ---------- Choix de départ ----------
  if (!genre) {
    const choisir = (g: Genre) => {
      haptique.selection();
      setGenre(g);
      setEtape(1);
    };
    return (
      <Ecran titre="Que voulez-vous signaler ?">
        <Apparition>
          <Tuile
            titre="L'eau monte"
            texte="Une rue, une cour ou une maison est inondée maintenant."
            icone={WavesHorizontal}
            fond={couleurs.heros}
            sur={couleurs.surHeros}
            vague={couleurs.herosVague}
            onPress={() => choisir('inondation')}
          />
        </Apparition>
        <Apparition index={1}>
          <Tuile
            titre="Un point noir"
            texte="Caniveau bouché, ordures, pont abîmé : ce qui causera la prochaine inondation."
            icone={Construction}
            fond={couleurs.marine}
            sur={couleurs.surFonce}
            vague={couleurs.marineVague}
            onPress={() => choisir('cause')}
          />
        </Apparition>
        {enAttente.map((e) => (
          <Carte key={e.cle}>
            <View style={styles.ligne}>
              <CloudOff size={22} color={e.erreur ? couleurs.erreur : couleurs.primaireFonce} />
              <View style={{ flex: 1 }}>
                <Texte variante="corpsGras">
                  {e.genre === 'cause' ? TYPES_CAUSE[e.donnees.type].libelle : NIVEAUX_INONDATION[e.donnees.niveau].libelle}
                </Texte>
                <Texte variante="petit" couleur={e.erreur ? couleurs.erreur : couleurs.texteSecondaire}>
                  {e.erreur ? `Refusé : ${e.erreur}` : "En attente de réseau, partira tout seul"}
                </Texte>
              </View>
              <BoutonIcone icone={Trash2} libelle="Supprimer ce signalement en attente" variante="transparent" onPress={() => retirer(e.cle)} />
            </View>
          </Carte>
        ))}
        <Bouton libelle="Quelqu'un est en danger : SOS" icone={Siren} variante="danger" onPress={() => router.push('/sos')} style={{ marginTop: espace.s }} />
      </Ecran>
    );
  }

  // ---------- Étapes ----------
  const pretAEnvoyer = !!position && (genre === 'cause' ? !!type && !!photo && (type !== 'AUTRE' || description.trim().length >= 5) : !!niveau);
  const reculer = () => {
    setErreur(null);
    if (etape === 1) setGenre(null);
    else setEtape(etape - 1);
  };

  return (
    <Ecran key={`${genre}-${etape}`}>
      <View style={styles.progression}>
        <BoutonIcone icone={ArrowLeft} libelle="Revenir en arrière" onPress={reculer} />
        <View style={{ flex: 1, gap: espace.xs }}>
          <Texte variante="petitGras" couleur={couleurs.texteSecondaire}>
            Étape {etape} sur {NB_ETAPES}
          </Texte>
          <BarreProgression valeur={etape / NB_ETAPES} />
        </View>
      </View>
      {erreur ? <Bandeau type="erreur" texte={erreur} /> : null}

      {etape === 1 ? (
        <>
          <Titre texte="Prenez une photo" aide={genre === 'cause' ? 'Montrez le problème de près. Évitez les visages et les plaques.' : 'Restez à distance de l’eau.'} />
          {photo ? (
            <>
              <Image source={{ uri: photo.uri }} style={styles.photo} accessibilityLabel="Votre photo" />
              <Bouton libelle="Continuer" icone={ArrowRight} onPress={() => setEtape(2)} />
              <Bouton libelle="Reprendre la photo" icone={Camera} variante="contour" onPress={() => prendrePhoto('camera')} />
            </>
          ) : (
            <>
              <Pressable
                onPress={() => prendrePhoto('camera')}
                accessibilityRole="button"
                accessibilityLabel="Prendre une photo"
                style={({ pressed }) => [styles.declencheur, ombre.moyenne, pressed ? { backgroundColor: couleurs.primairePresse, transform: [{ scale: 0.98 }] } : null]}
              >
                <Camera size={64} color={couleurs.surPrimaire} strokeWidth={1.8} />
                <Texte variante="titre2" couleur={couleurs.surPrimaire}>
                  Prendre une photo
                </Texte>
              </Pressable>
              <Bouton libelle="Choisir dans mes photos" icone={ImagePlus} variante="contour" onPress={() => prendrePhoto('galerie')} />
              {genre === 'inondation' ? <Bouton libelle="Continuer sans photo" variante="fantome" onPress={() => setEtape(2)} /> : null}
            </>
          )}
        </>
      ) : null}

      {etape === 2 ? (
        <>
          <Titre texte="Est-ce bien ici ?" aide="Touchez la carte pour corriger l'endroit." />
          <View style={styles.carte}>
            {position || !recherche ? (
              <MapView
                key={position ? 'gps' : 'defaut'}
                {...styleCarte()}
                style={StyleSheet.absoluteFill}
                provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
                initialRegion={{ ...(position ?? ABIDJAN), latitudeDelta: position ? 0.006 : 0.12, longitudeDelta: position ? 0.006 : 0.12 }}
                onPress={(e) => {
                  haptique.selection();
                  void placer(e.nativeEvent.coordinate);
                }}
                toolbarEnabled={false}
                accessibilityLabel="Carte de l'endroit signalé"
              >
                {position ? <Marker coordinate={position} pinColor={couleurs.primaire} title="Endroit signalé" /> : null}
              </MapView>
            ) : (
              <View style={styles.attente}>
                <ActivityIndicator color={couleurs.primaire} size="large" />
                <Texte variante="corps">Recherche de votre position…</Texte>
              </View>
            )}
          </View>
          <View style={[styles.ligne, { marginVertical: espace.sm }]} accessibilityLiveRegion="polite">
            <MapPin size={20} color={position ? couleurs.primaire : couleurs.erreur} />
            <Texte variante="corps" style={{ flex: 1 }}>
              {position
                ? commune
                  ? `Position trouvée à ${commune}`
                  : 'Position trouvée'
                : recherche
                  ? 'GPS en cours'
                  : 'GPS indisponible : touchez la carte à l’endroit du problème'}
            </Texte>
            <BoutonIcone icone={RefreshCw} libelle="Chercher à nouveau ma position" onPress={localiser} variante="transparent" />
          </View>
          {genre === 'cause' ? (
            <>
              <Champ
                libelle="Commune"
                value={commune}
                maxLength={80}
                onChangeText={(t) => {
                  communeSaisie.current = true;
                  setCommune(t);
                }}
                placeholder="Ex. : Cocody"
              />
              <Champ libelle="Quartier (facultatif)" value={quartier} onChangeText={setQuartier} maxLength={80} placeholder="Ex. : Riviera Palmeraie" />
            </>
          ) : null}
          <Bouton
            libelle="Oui, c'est ici"
            icone={ArrowRight}
            onPress={() => setEtape(3)}
            desactive={!position || (genre === 'cause' && !commune.trim() && !quartier.trim())}
          />
        </>
      ) : null}

      {etape === 3 ? (
        <>
          {genre === 'inondation' ? (
            <>
              <Titre texte="L'eau arrive où ?" />
              <SceneEau niveau={niveau} />
              <View style={{ gap: espace.s, marginTop: espace.m }} accessibilityRole="radiogroup">
                {(Object.keys(NIVEAUX_INONDATION) as NiveauInondation[]).map((n) => {
                  const s = NIVEAUX_INONDATION[n];
                  const plein = aplat(s);
                  return (
                    <Choix
                      key={n}
                      actif={niveau === n}
                      libelle={s.libelle}
                      aide={s.aide}
                      icone={s.icone}
                      couleur={s.couleur}
                      doux={s.doux}
                      plein={plein.fond}
                      surPlein={plein.texte}
                      onPress={() => setNiveau(n)}
                    />
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <Titre texte="Quel est le problème ?" />
              <View style={{ gap: espace.s }} accessibilityRole="radiogroup">
                {(Object.keys(TYPES_CAUSE) as TypeCause[]).map((t) => (
                  <Choix
                    key={t}
                    actif={type === t}
                    {...TYPES_CAUSE[t]}
                    couleur={couleurs.primaireFonce}
                    doux={couleurs.primaireDoux}
                    plein={couleurs.primaireFonce}
                    surPlein={couleurs.surAplat}
                    onPress={() => setType(t)}
                  />
                ))}
              </View>
            </>
          )}
          <View style={{ marginTop: espace.m }}>
            <Champ
              libelle={type === 'AUTRE' ? 'Décrivez le problème' : 'Ajouter un détail (facultatif)'}
              value={description}
              onChangeText={setDescription}
              maxLength={1000}
              placeholder="Ex. : devant la pharmacie, depuis lundi"
            />
          </View>
          <Bouton libelle="Envoyer" icone={Send} onPress={envoyer} chargement={envoi} desactive={!pretAEnvoyer} />
          {!pretAEnvoyer ? (
            <Texte variante="petit" couleur={couleurs.texteSecondaire} style={{ textAlign: 'center' }}>
              {genre === 'inondation'
                ? "Choisissez un niveau d'eau pour envoyer"
                : type === 'AUTRE'
                  ? 'Ajoutez quelques mots pour envoyer'
                  : 'Choisissez un problème pour envoyer'}
            </Texte>
          ) : null}
        </>
      ) : null}
    </Ecran>
  );
}

function Titre({ texte, aide }: { texte: string; aide?: string }) {
  return (
    <View style={{ marginBottom: espace.m }}>
      <Texte variante="titre1" accessibilityRole="header">
        {texte}
      </Texte>
      {aide ? (
        <Texte variante="corps" couleur={couleurs.texteSecondaire}>
          {aide}
        </Texte>
      ) : null}
    </View>
  );
}

function Tuile(p: { titre: string; texte: string; icone: LucideIcon; fond: string; sur: string; vague: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={p.onPress}
      accessibilityRole="button"
      accessibilityLabel={`${p.titre}. ${p.texte}`}
      style={({ pressed }) => [styles.tuile, ombre.moyenne, { backgroundColor: p.fond, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      <View style={styles.vagueTuile} pointerEvents="none">
        <Vagues hauteur={64} couleur={p.vague} opacite={0.55} />
      </View>
      <View style={styles.iconeTuile}>
        <p.icone size={32} color={p.sur} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1 }}>
        <Texte variante="titre1" couleur={p.sur}>
          {p.titre}
        </Texte>
        <Texte variante="corps" couleur={p.sur}>
          {p.texte}
        </Texte>
      </View>
    </Pressable>
  );
}

function Choix(p: {
  actif: boolean;
  libelle: string;
  aide: string;
  icone: LucideIcon;
  couleur: string;
  doux: string;
  plein: string;
  surPlein: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        haptique.selection();
        p.onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: p.actif }}
      accessibilityLabel={`${p.libelle} : ${p.aide}`}
      style={({ pressed }) => [
        styles.choix,
        { borderColor: p.actif ? p.couleur : couleurs.bordure, backgroundColor: p.actif ? p.doux : pressed ? couleurs.surfaceAlt : couleurs.surface },
      ]}
    >
      <View style={[styles.iconeChoix, { backgroundColor: p.actif ? p.plein : p.doux }]}>
        <p.icone size={24} color={p.actif ? p.surPlein : p.couleur} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1 }}>
        <Texte variante="corpsGras">{p.libelle}</Texte>
        <Texte variante="petit" couleur={couleurs.texteSecondaire}>
          {p.aide}
        </Texte>
      </View>
      <View style={[styles.radio, { borderColor: p.actif ? p.couleur : couleurs.bordureForte }]}>
        {p.actif ? <View style={[styles.radioPlein, { backgroundColor: p.couleur }]} /> : null}
      </View>
    </Pressable>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    ligne: { flexDirection: 'row', alignItems: 'center', gap: espace.s },
    progression: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, marginBottom: espace.l },
    tuile: { minHeight: 176, borderRadius: rayon.xl, padding: espace.l, marginBottom: espace.m, gap: espace.m, overflow: 'hidden' },
    vagueTuile: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 56 },
    iconeTuile: { width: 56, height: 56, borderRadius: rayon.l, backgroundColor: couleurs.voileClairFort, alignItems: 'center', justifyContent: 'center' },
    declencheur: {
      height: 280,
      borderRadius: rayon.xl,
      backgroundColor: couleurs.primaire,
      alignItems: 'center',
      justifyContent: 'center',
      gap: espace.m,
      marginBottom: espace.s,
    },
    photo: { width: '100%', height: 280, borderRadius: rayon.xl, marginBottom: espace.s },
    carte: { height: 260, borderRadius: rayon.xl, overflow: 'hidden', backgroundColor: couleurs.surfaceAlt },
    attente: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: espace.m },
    choix: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, borderWidth: 2, borderRadius: rayon.l, padding: espace.sm, minHeight: 72 },
    iconeChoix: { width: 48, height: 48, borderRadius: rayon.m, alignItems: 'center', justifyContent: 'center' },
    radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    radioPlein: { width: 12, height: 12, borderRadius: 6 },
    merci: { alignItems: 'center', paddingVertical: espace.xl },
    rondMerci: { width: 104, height: 104, borderRadius: rayon.rond, alignItems: 'center', justifyContent: 'center' },
  }),
);
