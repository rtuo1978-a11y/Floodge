import { useFocusEffect, useRouter } from 'expo-router';
import { Car, Check, Construction, LocateFixed, MapPin, RefreshCw, Route, Siren, Volume2, X } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polygon, Polyline, PROVIDER_GOOGLE, type LatLng } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Logo, NomMarque } from '../../components/Logo';
import { haptique } from '../../lib/haptique';
import { Bouton, BoutonIcone, PastilleNiveau, Texte } from '../../components/ui';
import { api } from '../../lib/api';
import { aplat, distance, duree, ilYa, lieuCause, NIVEAUX_ALERTE, NIVEAUX_INONDATION, NIVEAUX_RISQUE, ORDRE_ALERTES, STATUTS_CAUSE, TYPES_CAUSE } from '../../lib/format';
import { styleCarte } from '../../lib/styleCarte';
import { ABIDJAN, decoderPolyline, positionActuelle, positionConnue } from '../../lib/position';
import { lire } from '../../lib/voix';
import type { Alerte, Cause, Itineraire, NiveauRisque, Point, Signalement, ZoneFeature } from '../../lib/types';
import { couleurs, espace, ombre, rayon, taille, selonMode } from '../../theme';

/** Anneaux extérieurs d'une zone GeoJSON → coordonnées react-native-maps */
function contours(z: ZoneFeature): LatLng[][] {
  const polygones = z.geometry.type === 'Polygon' ? [z.geometry.coordinates] : z.geometry.coordinates;
  return polygones.map((p) => p[0].map(([longitude, latitude]) => ({ latitude, longitude })));
}

type Selection =
  | { type: 'zone'; zone: ZoneFeature }
  | { type: 'signalement'; signalement: Signalement }
  | { type: 'cause'; cause: Cause }
  | { type: 'itineraire'; texte: string; sur: boolean }
  | { type: 'destination' }
  | null;

const LEGENDE: NiveauRisque[] = ['FAIBLE', 'MODERE', 'ELEVE', 'TRES_ELEVE'];

export default function CarteEcran() {
  const router = useRouter();
  const carte = useRef<MapView>(null);
  const [position, setPosition] = useState<Point | null>(null);
  const [zones, setZones] = useState<ZoneFeature[]>([]);
  const [signalements, setSignalements] = useState<Signalement[]>([]);
  const [alertes, setAlertes] = useState<Alerte[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  // Filtres de la carte : niveaux de risque affichés + couche des signalements
  const [niveauxVisibles, setNiveauxVisibles] = useState<Set<NiveauRisque>>(new Set(LEGENDE));
  const [voirSignalements, setVoirSignalements] = useState(true);
  const [causes, setCauses] = useState<Cause[]>([]);
  const [voirCauses, setVoirCauses] = useState(true);

  function basculerNiveau(n: NiveauRisque) {
    haptique.selection();
    setNiveauxVisibles((avant) => {
      const apres = new Set(avant);
      if (apres.has(n)) apres.delete(n);
      else apres.add(n);
      return apres;
    });
  }

  const [destination, setDestination] = useState<Point | null>(null);
  const [itineraires, setItineraires] = useState<Itineraire[]>([]);
  const [calcul, setCalcul] = useState(false);

  const charger = useCallback(async () => {
    setErreur(null);
    setChargement(true);
    try {
      const [z, s, a, c] = await Promise.all([
        api.zones(),
        api.signalements({ heures: 48 }),
        api.alertes(positionConnue() ?? undefined),
        api.causes(),
      ]);
      setCauses(c.filter((x) => x.statut !== 'TRAITE'));
      setZones(z.features);
      setSignalements(s);
      setAlertes(a);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, []);

  // La carte s'affiche tout de suite ; la position arrive après et trie les alertes par distance
  const localiser = useCallback(async () => {
    const pos = await positionActuelle().catch(() => null);
    if (!pos) return;
    setPosition(pos);
    await api.alertes(pos).then(setAlertes, () => undefined);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void charger();
      void localiser();
    }, [charger, localiser]),
  );

  function recentrer() {
    const centre = position ?? ABIDJAN;
    carte.current?.animateToRegion({ ...centre, latitudeDelta: 0.05, longitudeDelta: 0.05 }, 400);
  }

  async function calculerItineraire() {
    if (!destination) return;
    const depart = position ?? (await positionActuelle());
    if (!depart) {
      setSelection({
        type: 'itineraire',
        texte: 'Activez la localisation pour calculer un itinéraire.',
        sur: false,
      });
      return;
    }
    setCalcul(true);
    try {
      const r = await api.itineraireSur(depart, destination);
      setItineraires(r.itineraires);
      const reco = r.recommande;
      setSelection({
        type: 'itineraire',
        sur: !!reco?.sur,
        texte:
          r.avertissement ??
          (reco
            ? `${(reco.distanceMetres / 1000).toFixed(1)} km · ${duree(reco.dureeSecondes)} · aucune rue inondée signalée`
            : 'Aucun itinéraire trouvé.'),
      });
      const tous = r.itineraires.flatMap((i) => decoderPolyline(i.polyline));
      if (tous.length) {
        carte.current?.fitToCoordinates(tous, {
          edgePadding: { top: 160, bottom: 280, left: 40, right: 40 },
          animated: true,
        });
      }
    } catch (e) {
      setSelection({
        type: 'itineraire',
        texte: (e as Error).message,
        sur: false,
      });
    } finally {
      setCalcul(false);
    }
  }

  function effacerItineraire() {
    setDestination(null);
    setItineraires([]);
    setSelection(null);
  }

  const alerteUrgente = ORDRE_ALERTES.filter((n) => n !== 'INFO')
    .map((n) => alertes.find((a) => a.niveau === n))
    .find(Boolean);

  /** La carte racontée à voix haute, pour ceux qui ne la voient pas. */
  function ecouterSituation() {
    haptique.selection();
    const eleves = zones.filter((z) => z.properties.niveau === 'ELEVE' || z.properties.niveau === 'TRES_ELEVE');
    void lire(
      [
        alerteUrgente
          ? `Alerte ${NIVEAUX_ALERTE[alerteUrgente.niveau].libelle}. ${alerteUrgente.titre}. ${alerteUrgente.message}`
          : 'Aucune alerte en cours.',
        eleves.length ? `Zones à risque élevé : ${eleves.slice(0, 5).map((z) => z.properties.nom).join(', ')}.` : 'Aucune zone à risque élevé.',
        signalements.length ? `${signalements.length} signalements d'eau depuis deux jours.` : "Aucun signalement d'eau depuis deux jours.",
      ].join(' '),
    );
  }

  const styleAlerte = alerteUrgente ? aplat(NIVEAUX_ALERTE[alerteUrgente.niveau]) : null;
  const IconeAlerte = NIVEAUX_ALERTE[alerteUrgente?.niveau ?? 'INFO'].icone;

  return (
    <View style={{ flex: 1, backgroundColor: couleurs.fond }}>
      <MapView
        ref={carte}
        {...styleCarte()}
        style={StyleSheet.absoluteFill}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={{
          ...ABIDJAN,
          latitudeDelta: 0.18,
          longitudeDelta: 0.18,
        }}
        showsUserLocation
        showsMyLocationButton={false}
        toolbarEnabled={false}
        onPress={() => !destination && setSelection(null)}
        onLongPress={(e) => {
          setDestination(e.nativeEvent.coordinate);
          setItineraires([]);
          setSelection({ type: 'destination' });
        }}
      >
        {zones
          .filter((z) => niveauxVisibles.has(z.properties.niveau))
          .map((z) =>
            contours(z).map((coords, i) => (
              <Polygon
                key={`${z.properties.code}-${i}`}
                coordinates={coords}
                fillColor={`${aplat(NIVEAUX_RISQUE[z.properties.niveau]).fond}4D`}
                strokeColor={NIVEAUX_RISQUE[z.properties.niveau].couleur}
                strokeWidth={2}
                tappable
                onPress={() => {
                  haptique.selection();
                  setSelection({ type: 'zone', zone: z });
                }}
              />
            )),
          )}

        {(voirSignalements ? signalements : []).map((s) => {
          const n = NIVEAUX_INONDATION[s.niveau];
          return (
            <Marker
              key={s.id}
              coordinate={s}
              pinColor={aplat(n).fond}
              tracksViewChanges={false}
              accessibilityLabel={`Signalement ${n.libelle}`}
              onPress={() => setSelection({ type: 'signalement', signalement: s })}
            >
              <View style={[styles.marqueur, { backgroundColor: aplat(n).fond }]}>
                <n.icone size={16} color={aplat(n).texte} strokeWidth={2.5} />
              </View>
            </Marker>
          );
        })}

        {/* Points noirs : carrés bleu nuit, pour ne pas les confondre avec l'eau (ronds de couleur) */}
        {(voirCauses ? causes : []).map((c) => {
          const t = TYPES_CAUSE[c.type];
          return (
            <Marker
              key={c.id}
              coordinate={c}
              pinColor={couleurs.pointNoir}
              title={`Point noir : ${t.libelle}`}
              tracksViewChanges={false}
              accessibilityLabel={`Point noir : ${t.libelle}`}
              onPress={() => {
                haptique.selection();
                setSelection({ type: 'cause', cause: c });
              }}
            >
              <View style={[styles.marqueur, styles.marqueurCause]}>
                <t.icone size={16} color={couleurs.surPointNoir} strokeWidth={2.5} />
              </View>
            </Marker>
          );
        })}

        {itineraires.map((it, i) => (
          <Polyline
            key={i}
            coordinates={decoderPolyline(it.polyline)}
            strokeWidth={i === 0 ? 6 : 4}
            strokeColor={i === 0 ? (it.sur ? couleurs.primaire : couleurs.risque) : couleurs.bordureForte}
            zIndex={i === 0 ? 2 : 1}
          />
        ))}

        {destination ? <Marker coordinate={destination} title="Destination" pinColor={couleurs.primaire} /> : null}
      </MapView>

      {/* ---------- Haut : en-tête flottant, alerte, légende ---------- */}
      <SafeAreaView edges={['top']} style={styles.haut} pointerEvents="box-none">
        <View style={[styles.barre, ombre.moyenne]}>
          <Logo taille={36} />
          <View style={{ flex: 1 }}>
            <NomMarque taille={19} />
            <Texte variante="petit" couleur={couleurs.texteSecondaire} numberOfLines={1}>
              {chargement ? 'Mise à jour…' : `Eau : ${signalements.length}, points noirs : ${causes.length}`}
            </Texte>
          </View>
          <BoutonIcone icone={Volume2} libelle="Écouter la situation" onPress={ecouterSituation} variante="transparent" />
          {chargement ? (
            <ActivityIndicator color={couleurs.primaire} style={{ width: taille.cible }} />
          ) : (
            <BoutonIcone icone={RefreshCw} libelle="Actualiser la carte" onPress={charger} variante="transparent" />
          )}
        </View>

        {alerteUrgente ? (
          <Pressable
            onPress={() => router.push('/alertes')}
            accessibilityRole="button"
            accessibilityLabel={`Alerte ${NIVEAUX_ALERTE[alerteUrgente.niveau].libelle} : ${alerteUrgente.titre}. Voir les alertes`}
            style={({ pressed }) => [
              styles.alerte,
              {
                backgroundColor: styleAlerte!.fond,
                opacity: pressed ? 0.9 : 1,
              },
              ombre.moyenne,
            ]}
          >
            <IconeAlerte size={24} color={styleAlerte!.texte} strokeWidth={2.4} />
            <View style={{ flex: 1 }}>
              <Texte variante="corpsGras" couleur={styleAlerte!.texte} numberOfLines={2}>
                {alerteUrgente.titre}
              </Texte>
              <Texte variante="petit" couleur={styleAlerte!.texte} numberOfLines={1}>
                {[
                  NIVEAUX_ALERTE[alerteUrgente.niveau].libelle,
                  distance(alerteUrgente.distanceKm),
                  alerteUrgente.publieeLe ? ilYa(alerteUrgente.publieeLe) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Texte>
            </View>
          </Pressable>
        ) : null}

        {erreur ? (
          <Pressable onPress={charger} style={[styles.alerte, { backgroundColor: couleurs.erreur }]} accessibilityRole="button">
            <Texte variante="petitGras" couleur={couleurs.surAplat}>
              {erreur} — toucher pour réessayer
            </Texte>
          </Pressable>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.legende}
          accessibilityLabel="Filtres de la carte"
        >
          <Pressable
            onPress={() => {
              haptique.selection();
              setVoirSignalements((v) => !v);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: voirSignalements }}
            accessibilityLabel="Afficher les signalements"
            style={[styles.puce, voirSignalements ? styles.puceActive : null, ombre.faible]}
          >
            <MapPin size={14} color={voirSignalements ? couleurs.surPrimaire : couleurs.texteSecondaire} />
            <Texte variante="legende" couleur={voirSignalements ? couleurs.surPrimaire : couleurs.texteSecondaire}>
              EAU
            </Texte>
          </Pressable>
          <Pressable
            onPress={() => {
              haptique.selection();
              setVoirCauses((v) => !v);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: voirCauses }}
            accessibilityLabel="Afficher les points noirs"
            style={[styles.puce, voirCauses ? { backgroundColor: couleurs.primaireFonce } : null, ombre.faible]}
          >
            <Construction size={14} color={voirCauses ? couleurs.surPrimaire : couleurs.texteSecondaire} />
            <Texte variante="legende" couleur={voirCauses ? couleurs.surPrimaire : couleurs.texteSecondaire}>
              POINTS NOIRS
            </Texte>
          </Pressable>
          {LEGENDE.map((n) => {
            const actif = niveauxVisibles.has(n);
            return (
              <Pressable
                key={n}
                onPress={() => basculerNiveau(n)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: actif }}
                accessibilityLabel={`Zones ${NIVEAUX_RISQUE[n].libelle}`}
                style={[styles.puce, ombre.faible, !actif ? { backgroundColor: couleurs.surfaceAlt } : null]}
              >
                <View
                  style={[
                    styles.pointLegende,
                    {
                      backgroundColor: actif ? aplat(NIVEAUX_RISQUE[n]).fond : couleurs.bordureForte,
                    },
                  ]}
                >
                  {actif ? <Check size={10} color={aplat(NIVEAUX_RISQUE[n]).texte} strokeWidth={4} /> : null}
                </View>
                <Texte variante="legende" couleur={actif ? couleurs.texte : couleurs.texteDesactive}>
                  {NIVEAUX_RISQUE[n].libelle.replace('Risque ', '').toUpperCase()}
                </Texte>
              </Pressable>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      {/* ---------- Bas : boutons flottants + panneau contextuel ---------- */}
      <View style={styles.bas} pointerEvents="box-none">
        <View style={styles.flottants} pointerEvents="box-none">
          <View style={{ gap: espace.s }}>
            <BoutonIcone icone={LocateFixed} libelle="Centrer sur ma position" onPress={recentrer} />
            <Pressable
              onPress={() => {
                haptique.appui();
                router.push(
                  destination
                    ? { pathname: '/conduite', params: { lat: String(destination.latitude), lng: String(destination.longitude) } }
                    : '/conduite',
                );
              }}
              accessibilityRole="button"
              accessibilityLabel="Mode conduite"
              style={({ pressed }) => [styles.conduire, ombre.moyenne, { opacity: pressed ? 0.8 : 1 }]}
            >
              <Car size={24} color={couleurs.surPrimaire} />
              <Texte variante="boutonPetit" couleur={couleurs.surPrimaire}>
                Je conduis
              </Texte>
            </Pressable>
          </View>
          <Pressable
            onPress={() => {
              haptique.appui();
              router.push('/sos');
            }}
            accessibilityRole="button"
            accessibilityLabel="SOS : demander du secours"
            style={({ pressed }) => [styles.sos, { backgroundColor: pressed ? couleurs.sosPresse : couleurs.sos }, ombre.forte]}
          >
            <Siren size={22} color={couleurs.surFonce} strokeWidth={2.4} />
            <Texte variante="legende" couleur={couleurs.surFonce}>
              SOS
            </Texte>
          </Pressable>
        </View>

        <View style={[styles.panneau, ombre.forte]}>
          <View style={styles.poignee} />
          <Panneau
            selection={selection}
            destination={destination}
            calcul={calcul}
            onCalculer={calculerItineraire}
            onEffacer={effacerItineraire}
            onOuvrirSignalement={(id) => router.push(`/signalement/${id}`)}
            onOuvrirCause={(id) => router.push(`/cause/${id}`)}
            onFermer={() => setSelection(null)}
          />
        </View>
      </View>
    </View>
  );
}

function Panneau({
  selection,
  destination,
  calcul,
  onCalculer,
  onEffacer,
  onOuvrirSignalement,
  onOuvrirCause,
  onFermer,
}: {
  selection: Selection;
  destination: Point | null;
  calcul: boolean;
  onCalculer: () => void;
  onEffacer: () => void;
  onOuvrirSignalement: (id: string) => void;
  onOuvrirCause: (id: string) => void;
  onFermer: () => void;
}) {
  if (selection?.type === 'zone') {
    const p = selection.zone.properties;
    return (
      <>
        <View style={styles.entreHaut}>
          <View style={{ flex: 1 }}>
            <Texte variante="titre3">{p.nom}</Texte>
            <Texte variante="petit" couleur={couleurs.texteSecondaire}>
              {p.commune}
              {p.estDemo ? ' · zone de démonstration' : ''}
            </Texte>
          </View>
          <BoutonIcone icone={X} libelle="Fermer" onPress={onFermer} variante="transparent" />
        </View>
        <View style={styles.ligne}>
          <PastilleNiveau s={NIVEAUX_RISQUE[p.niveau]} />
          <Texte variante="petit" couleur={couleurs.texteSecondaire}>
            Indice {Math.round(p.score)}/100
          </Texte>
        </View>
      </>
    );
  }

  if (selection?.type === 'signalement') {
    const s = selection.signalement;
    return (
      <>
        <View style={styles.entreHaut}>
          <View style={{ flex: 1, gap: espace.xs }}>
            <PastilleNiveau s={NIVEAUX_INONDATION[s.niveau]} />
            <Texte variante="corps" numberOfLines={2}>
              {s.description}
            </Texte>
            <Texte variante="petit" couleur={couleurs.texteSecondaire}>
              {[s.commune, ilYa(s.createdAt), `${s._count.confirmations} confirmation(s)`].filter(Boolean).join(' · ')}
            </Texte>
          </View>
          <BoutonIcone icone={X} libelle="Fermer" onPress={onFermer} variante="transparent" />
        </View>
        <Bouton libelle="Voir le détail" variante="secondaire" petit onPress={() => onOuvrirSignalement(s.id)} />
      </>
    );
  }

  if (selection?.type === 'cause') {
    const c = selection.cause;
    return (
      <>
        <View style={styles.entreHaut}>
          <View style={{ flex: 1, gap: espace.xs }}>
            <Texte variante="titre3">{TYPES_CAUSE[c.type].libelle}</Texte>
            <Texte variante="petit" couleur={couleurs.texteSecondaire}>
              {lieuCause(c)}, signalé {ilYa(c.createdAt)}
            </Texte>
            <PastilleNiveau s={STATUTS_CAUSE[c.statut]} />
          </View>
          <BoutonIcone icone={X} libelle="Fermer" onPress={onFermer} variante="transparent" />
        </View>
        <Bouton libelle="Voir le dossier" variante="secondaire" petit onPress={() => onOuvrirCause(c.id)} />
      </>
    );
  }

  if (destination) {
    const alerte = selection?.type === 'itineraire' && !selection.sur;
    return (
      <>
        <Texte variante="titre3">Itinéraire sûr</Texte>
        <Texte variante="petit" couleur={alerte ? couleurs.risque : couleurs.texteSecondaire}>
          {selection?.type === 'itineraire'
            ? selection.texte
            : 'Destination choisie. Calculez un trajet qui évite les rues signalées inondées.'}
        </Texte>
        <View style={styles.ligne}>
          <Bouton libelle="Calculer" icone={Route} onPress={onCalculer} chargement={calcul} style={{ flex: 1 }} petit />
          <Bouton libelle="Effacer" variante="contour" onPress={onEffacer} style={{ flex: 1 }} petit />
        </View>
      </>
    );
  }

  return (
    <View style={styles.ligne}>
      <View style={styles.iconeAide}>
        <Route size={20} color={couleurs.primaire} />
      </View>
      <Texte variante="petit" couleur={couleurs.texteSecondaire} style={{ flex: 1 }}>
        Touchez la carte pour voir le détail. Appui long : trajet qui évite les rues inondées.
      </Texte>
    </View>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    haut: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      paddingHorizontal: espace.m,
      gap: espace.s,
    },
    barre: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: espace.sm,
      backgroundColor: couleurs.surface,
      borderRadius: rayon.l,
      paddingLeft: espace.sm,
      paddingRight: espace.xs,
      paddingVertical: espace.s,
      marginTop: espace.s,
    },
    alerte: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: espace.sm,
      borderRadius: rayon.l,
      paddingHorizontal: espace.m,
      paddingVertical: espace.sm,
      minHeight: taille.cible,
    },
    legende: { gap: espace.s, paddingVertical: espace.xs },
    puce: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: espace.xs,
      backgroundColor: couleurs.surface,
      borderRadius: rayon.rond,
      paddingHorizontal: espace.sm,
      minHeight: 48,
    },
    pointLegende: {
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    puceActive: { backgroundColor: couleurs.primaire },
    marqueur: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2.5,
      borderColor: couleurs.surface,
    },
    conduire: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: espace.s,
      minHeight: 56,
      paddingHorizontal: espace.m,
      borderRadius: rayon.rond,
      backgroundColor: couleurs.primaire,
    },
    marqueurCause: { borderRadius: 8, backgroundColor: couleurs.pointNoir },
    bas: { position: 'absolute', left: 0, right: 0, bottom: 0 },
    flottants: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
      paddingHorizontal: espace.m,
      marginBottom: espace.sm,
    },
    sos: {
      width: 68,
      height: 68,
      borderRadius: 34,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 4,
      borderColor: couleurs.surface,
    },
    panneau: {
      backgroundColor: couleurs.surface,
      borderTopLeftRadius: rayon.xl,
      borderTopRightRadius: rayon.xl,
      paddingHorizontal: espace.m,
      paddingTop: espace.s,
      paddingBottom: espace.m,
      gap: espace.s,
    },
    poignee: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: couleurs.bordureForte,
      marginBottom: espace.xs,
    },
    entreHaut: { flexDirection: 'row', alignItems: 'flex-start', gap: espace.s },
    ligne: { flexDirection: 'row', alignItems: 'center', gap: espace.s },
    iconeAide: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: couleurs.primaireDoux,
      alignItems: 'center',
      justifyContent: 'center',
    },
  }),
);
