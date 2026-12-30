import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Car, Check, ChevronRight, Construction, Droplets, Hand, Layers, LocateFixed, Map as Zones, Route, Search, Siren, X, type LucideIcon } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polygon, Polyline, PROVIDER_GOOGLE, type LatLng } from 'react-native-maps';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Apparition } from '../../components/anim';
import { IconeCiel } from '../../components/Meteo';
import { Verdict } from '../../components/Situation';
import { Bandeau, Bouton, BoutonIcone, PastilleNiveau, Squelette, Texte } from '../../components/ui';
import { api } from '../../lib/api';
import { aplat, distance, duree, ilYa, lieuCause, NIVEAUX_ALERTE, NIVEAUX_INONDATION, NIVEAUX_RISQUE, ORDRE_ALERTES, STATUTS_CAUSE, TYPES_CAUSE } from '../../lib/format';
import { haptique } from '../../lib/haptique';
import { useLieu } from '../../lib/lieu';
import { ABIDJAN, decoderPolyline, positionActuelle, positionConnue } from '../../lib/position';
import { styleCarte } from '../../lib/styleCarte';
import type { Alerte, Cause, Itineraire, NiveauRisque, Point, Signalement, ZoneFeature } from '../../lib/types';
import { couleurs, espace, ombre, placeBarre, rayon, selonMode } from '../../theme';

/** Anneaux extérieurs d'une zone GeoJSON → coordonnées react-native-maps */
function contours(z: ZoneFeature): LatLng[][] {
  const polygones = z.geometry.type === 'Polygon' ? [z.geometry.coordinates] : z.geometry.coordinates;
  return polygones.map((p) => p[0].map(([longitude, latitude]) => ({ latitude, longitude })));
}

type Selection =
  | { type: 'lieu'; point: Point; nom?: string }
  | { type: 'signalement'; signalement: Signalement }
  | { type: 'cause'; cause: Cause }
  | { type: 'calques' }
  | null;

const LEGENDE: NiveauRisque[] = ['FAIBLE', 'MODERE', 'ELEVE', 'TRES_ELEVE'];
const AIDE_VUE = 'flowmanage.carte.aide';
/** La carte ouverte se remet à jour toute seule. */
const INTERVALLE_MS = 60_000;

/** Carte : une recherche en haut, un endroit touché, et une fiche dit ce qui s'y passe. */
export default function CarteEcran() {
  const router = useRouter();
  const marges = useSafeAreaInsets();
  const params = useLocalSearchParams<{ lat?: string; lng?: string; nom?: string }>();
  const carte = useRef<MapView>(null);
  const [position, setPosition] = useState<Point | null>(positionConnue());
  const [zones, setZones] = useState<ZoneFeature[]>([]);
  const [signalements, setSignalements] = useState<Signalement[]>([]);
  const [alertes, setAlertes] = useState<Alerte[]>([]);
  const [causes, setCauses] = useState<Cause[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [calques, setCalques] = useState({ eau: true, causes: true, zones: true });
  const [aide, setAide] = useState(false);
  const [itineraires, setItineraires] = useState<Itineraire[]>([]);
  const [trajet, setTrajet] = useState<{ texte: string; sur: boolean } | null>(null);
  const [calcul, setCalcul] = useState(false);

  const charger = useCallback(async () => {
    try {
      const [z, s, a, c] = await Promise.all([api.zones(), api.signalements({ heures: 48 }), api.alertes(positionConnue() ?? undefined), api.causes()]);
      setZones(z.features);
      setSignalements(s);
      setAlertes(a);
      setCauses(c.filter((x) => x.statut !== 'TRAITE'));
      setErreur(null);
    } catch (e) {
      setErreur((e as Error).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void charger();
      // La carte s'affiche tout de suite ; la position arrive après et trie les alertes par distance
      void positionActuelle()
        .catch(() => null)
        .then((p) => {
          if (!p) return;
          setPosition(p);
          void api.alertes(p).then(setAlertes, () => undefined);
        });
      const minuterie = setInterval(() => void charger(), INTERVALLE_MS);
      return () => clearInterval(minuterie);
    }, [charger]),
  );

  useEffect(() => {
    AsyncStorage.getItem(AIDE_VUE)
      .then((v) => setAide(!v))
      .catch(() => null);
  }, []);

  function effacerTrajet() {
    setItineraires([]);
    setTrajet(null);
  }

  function choisir(s: Selection) {
    haptique.selection();
    effacerTrajet();
    setSelection(s);
    if (aide) {
      setAide(false);
      void AsyncStorage.setItem(AIDE_VUE, 'oui').catch(() => null);
    }
  }

  /** Centre un peu plus haut que l'écran : la fiche en cache le bas. */
  const centrer = useCallback((p: Point, delta = 0.022) => {
    carte.current?.animateToRegion({ latitude: p.latitude - delta * 0.28, longitude: p.longitude, latitudeDelta: delta, longitudeDelta: delta }, 500);
  }, []);

  // Endroit envoyé par la recherche ou par la page d'un lieu
  const { lat, lng, nom } = params;
  useEffect(() => {
    if (!lat || !lng) return;
    const point = { latitude: Number(lat), longitude: Number(lng) };
    setItineraires([]);
    setTrajet(null);
    setSelection({ type: 'lieu', point, nom: nom || undefined });
    // La carte a besoin d'un instant quand l'onglet s'ouvre pour la première fois
    const t = setTimeout(() => centrer(point), 600);
    return () => clearTimeout(t);
  }, [lat, lng, nom, centrer]);

  async function calculerTrajet(destination: Point) {
    const depart = position ?? (await positionActuelle());
    if (!depart) return setTrajet({ texte: 'Activez la localisation pour calculer un trajet.', sur: false });
    setCalcul(true);
    try {
      const r = await api.itineraireSur(depart, destination);
      setItineraires(r.itineraires);
      const reco = r.recommande;
      setTrajet({
        sur: !!reco?.sur,
        texte: r.avertissement ?? (reco ? `${(reco.distanceMetres / 1000).toFixed(1).replace('.', ',')} km, ${duree(reco.dureeSecondes)}, aucune rue inondée signalée` : 'Aucun trajet trouvé.'),
      });
      const tous = r.itineraires.flatMap((i) => decoderPolyline(i.polyline));
      if (tous.length) carte.current?.fitToCoordinates(tous, { edgePadding: { top: 160, bottom: 420, left: 40, right: 40 }, animated: true });
    } catch (e) {
      setTrajet({ texte: (e as Error).message, sur: false });
    } finally {
      setCalcul(false);
    }
  }

  const alerteUrgente = ORDRE_ALERTES.filter((n) => n !== 'INFO')
    .map((n) => alertes.find((a) => a.niveau === n))
    .find(Boolean);
  const styleAlerte = alerteUrgente ? aplat(NIVEAUX_ALERTE[alerteUrgente.niveau]) : null;
  const IconeAlerte = NIVEAUX_ALERTE[alerteUrgente?.niveau ?? 'INFO'].icone;
  const lieu = selection?.type === 'lieu' ? selection : null;
  const bas = placeBarre(marges.bottom);

  return (
    <View style={{ flex: 1, backgroundColor: couleurs.fond }}>
      <MapView
        ref={carte}
        {...styleCarte()}
        style={StyleSheet.absoluteFill}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        initialRegion={{ ...ABIDJAN, latitudeDelta: 0.18, longitudeDelta: 0.18 }}
        showsUserLocation
        showsMyLocationButton={false}
        toolbarEnabled={false}
        onPress={(e) => choisir({ type: 'lieu', point: e.nativeEvent.coordinate })}
      >
        {(calques.zones ? zones : []).map((z) =>
          contours(z).map((coords, i) => (
            <Polygon
              key={`${z.properties.code}-${i}`}
              coordinates={coords}
              fillColor={`${aplat(NIVEAUX_RISQUE[z.properties.niveau]).fond}3D`}
              strokeColor={`${NIVEAUX_RISQUE[z.properties.niveau].couleur}B3`}
              strokeWidth={1.5}
            />
          )),
        )}

        {(calques.eau ? signalements : []).map((s) => {
          const n = NIVEAUX_INONDATION[s.niveau];
          return (
            <Marker
              key={s.id}
              coordinate={s}
              pinColor={aplat(n).fond}
              tracksViewChanges={false}
              accessibilityLabel={`Signalement ${n.libelle}`}
              onPress={() => choisir({ type: 'signalement', signalement: s })}
            >
              <View style={[styles.marqueur, { backgroundColor: aplat(n).fond }]}>
                <n.icone size={18} color={aplat(n).texte} strokeWidth={2.5} />
              </View>
            </Marker>
          );
        })}

        {/* Points noirs : carrés bleu nuit, pour ne pas les confondre avec l'eau (ronds de couleur) */}
        {(calques.causes ? causes : []).map((c) => {
          const t = TYPES_CAUSE[c.type];
          return (
            <Marker
              key={c.id}
              coordinate={c}
              pinColor={couleurs.pointNoir}
              title={`Point noir : ${t.libelle}`}
              tracksViewChanges={false}
              accessibilityLabel={`Point noir : ${t.libelle}`}
              onPress={() => choisir({ type: 'cause', cause: c })}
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

        {lieu ? <Marker key={`lieu-${lieu.point.latitude}-${lieu.point.longitude}`} coordinate={lieu.point} title={lieu.nom ?? 'Endroit choisi'} pinColor={couleurs.primaire} /> : null}
      </MapView>

      {/* ---------- Haut : recherche, et l'alerte la plus grave s'il y en a une ---------- */}
      <SafeAreaView edges={['top']} style={styles.haut} pointerEvents="box-none">
        <View style={[styles.recherche, ombre.moyenne]}>
          <Pressable onPress={() => router.push('/recherche')} accessibilityRole="search" accessibilityLabel="Chercher un endroit" style={styles.champ}>
            <Search size={22} color={couleurs.primaire} strokeWidth={2.5} />
            <Texte variante="corps" couleur={lieu?.nom ? couleurs.texte : couleurs.texteSecondaire} numberOfLines={1} style={{ flex: 1 }}>
              {lieu?.nom ?? 'Chercher un endroit'}
            </Texte>
          </Pressable>
          <BoutonIcone icone={Layers} libelle="Choisir ce que la carte affiche" variante="transparent" onPress={() => choisir(selection?.type === 'calques' ? null : { type: 'calques' })} />
        </View>

        {alerteUrgente && !selection ? (
          <Pressable
            onPress={() => router.push('/alertes')}
            accessibilityRole="button"
            accessibilityLabel={`Alerte ${NIVEAUX_ALERTE[alerteUrgente.niveau].libelle} : ${alerteUrgente.titre}. Voir les alertes`}
            style={({ pressed }) => [styles.alerte, { backgroundColor: styleAlerte!.fond, opacity: pressed ? 0.9 : 1 }, ombre.moyenne]}
          >
            <IconeAlerte size={22} color={styleAlerte!.texte} strokeWidth={2.4} />
            <View style={{ flex: 1 }}>
              <Texte variante="petitGras" couleur={styleAlerte!.texte} numberOfLines={1}>
                {alerteUrgente.titre}
              </Texte>
              <Texte variante="legende" couleur={styleAlerte!.texte} numberOfLines={1}>
                {[distance(alerteUrgente.distanceKm), alerteUrgente.publieeLe ? ilYa(alerteUrgente.publieeLe) : null].filter(Boolean).join(', ')}
              </Texte>
            </View>
            <ChevronRight size={20} color={styleAlerte!.texte} />
          </Pressable>
        ) : null}
        {erreur ? <Bandeau type="erreur" texte={`${erreur} Touchez pour réessayer.`} onPress={() => void charger()} /> : null}
      </SafeAreaView>

      {/* ---------- Bas : trois boutons, ou la fiche de ce qu'on a touché ---------- */}
      <View style={[styles.bas, { bottom: bas }]} pointerEvents="box-none">
        {selection ? (
          <Apparition key={selection.type}>
            <View style={[styles.fiche, ombre.forte]}>
              {selection.type === 'lieu' ? (
                <FicheEndroit
                  point={selection.point}
                  nom={selection.nom}
                  trajet={trajet}
                  calcul={calcul}
                  onTrajet={() => void calculerTrajet(selection.point)}
                  onConduire={() => router.push({ pathname: '/conduite', params: { lat: String(selection.point.latitude), lng: String(selection.point.longitude) } })}
                  onTout={(n) => router.push({ pathname: '/lieu', params: { lat: String(selection.point.latitude), lng: String(selection.point.longitude), nom: n } })}
                  onFermer={() => choisir(null)}
                />
              ) : selection.type === 'signalement' ? (
                <>
                  <EnTete titre={selection.signalement.description} detail={[selection.signalement.commune, ilYa(selection.signalement.createdAt)].filter(Boolean).join(', ')} onFermer={() => choisir(null)} />
                  <PastilleNiveau s={NIVEAUX_INONDATION[selection.signalement.niveau]} />
                  <Bouton libelle="Voir le signalement" petit onPress={() => router.push(`/signalement/${selection.signalement.id}`)} />
                </>
              ) : selection.type === 'cause' ? (
                <>
                  <EnTete titre={TYPES_CAUSE[selection.cause.type].libelle} detail={`${lieuCause(selection.cause)}, signalé ${ilYa(selection.cause.createdAt)}`} onFermer={() => choisir(null)} />
                  <PastilleNiveau s={STATUTS_CAUSE[selection.cause.statut]} />
                  <Bouton libelle="Voir le dossier" petit onPress={() => router.push(`/cause/${selection.cause.id}`)} />
                </>
              ) : (
                <>
                  <EnTete titre="Afficher sur la carte" onFermer={() => choisir(null)} />
                  <Calque icone={Droplets} libelle="Eau signalée" actif={calques.eau} onPress={() => setCalques((c) => ({ ...c, eau: !c.eau }))} />
                  <Calque icone={Construction} libelle="Points noirs" actif={calques.causes} onPress={() => setCalques((c) => ({ ...c, causes: !c.causes }))} />
                  <Calque icone={Zones} libelle="Quartiers inondables" actif={calques.zones} onPress={() => setCalques((c) => ({ ...c, zones: !c.zones }))}>
                    <View style={styles.legende}>
                      {LEGENDE.map((n) => (
                        <View key={n} style={styles.ligne}>
                          <View style={[styles.point, { backgroundColor: aplat(NIVEAUX_RISQUE[n]).fond }]} />
                          <Texte variante="legende" couleur={couleurs.texteSecondaire}>
                            {NIVEAUX_RISQUE[n].libelle.replace('Risque ', '')}
                          </Texte>
                        </View>
                      ))}
                    </View>
                  </Calque>
                </>
              )}
            </View>
          </Apparition>
        ) : (
          <View style={styles.flottants} pointerEvents="box-none">
            <View style={{ gap: espace.s, alignItems: 'flex-start' }} pointerEvents="box-none">
              {aide ? (
                <View style={[styles.aide, ombre.moyenne]}>
                  <Hand size={18} color={couleurs.surPrimaire} strokeWidth={2.4} />
                  <Texte variante="petitGras" couleur={couleurs.surPrimaire}>
                    Touchez un endroit
                  </Texte>
                </View>
              ) : null}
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
            <BoutonIcone icone={LocateFixed} libelle="Centrer sur ma position" onPress={() => carte.current?.animateToRegion({ ...(position ?? ABIDJAN), latitudeDelta: 0.03, longitudeDelta: 0.03 }, 400)} style={[styles.gros, ombre.moyenne]} />
          </View>
        )}
      </View>
    </View>
  );
}

function EnTete({ titre, detail, droite, onFermer }: { titre: string; detail?: string | null; droite?: ReactNode; onFermer: () => void }) {
  return (
    <View style={styles.enTete}>
      <View style={{ flex: 1 }}>
        <Texte variante="titre2" numberOfLines={2} accessibilityRole="header">
          {titre}
        </Texte>
        {detail ? (
          <Texte variante="petit" couleur={couleurs.texteSecondaire} numberOfLines={1}>
            {detail}
          </Texte>
        ) : null}
      </View>
      {droite}
      <BoutonIcone icone={X} libelle="Fermer" onPress={onFermer} variante="transparent" />
    </View>
  );
}

/** Ce qui se passe à l'endroit touché, remis à jour chaque minute. */
function FicheEndroit({
  point,
  nom,
  trajet,
  calcul,
  onTrajet,
  onConduire,
  onTout,
  onFermer,
}: {
  point: Point;
  nom?: string;
  trajet: { texte: string; sur: boolean } | null;
  calcul: boolean;
  onTrajet: () => void;
  onConduire: () => void;
  onTout: (nom: string) => void;
  onFermer: () => void;
}) {
  const { meteo, situation, erreur } = useLieu(point);
  const titre = nom ?? situation?.lieu.nom ?? (situation ? 'Endroit choisi' : '…');
  const n = situation?.signalements.length ?? 0;
  return (
    <>
      <EnTete
        titre={titre}
        detail={situation?.lieu.detail}
        onFermer={onFermer}
        droite={
          meteo ? (
            <View style={styles.temps} accessible accessibilityLabel={`${meteo.maintenant.temperature} degrés`}>
              <IconeCiel ciel={meteo.maintenant.ciel} jour={meteo.maintenant.jour} taille={38} surClair />
              <Texte variante="titre2">{meteo.maintenant.temperature}°</Texte>
            </View>
          ) : null
        }
      />
      {situation ? <Verdict s={situation} /> : erreur ? <Bandeau type="erreur" texte={erreur} /> : <Squelette hauteur={84} style={{ marginBottom: 0 }} />}
      {trajet ? (
        <View style={styles.ligne} accessibilityLiveRegion="polite">
          <Route size={20} color={trajet.sur ? couleurs.succes : couleurs.risque} strokeWidth={2.4} />
          <Texte variante="petitGras" couleur={trajet.sur ? couleurs.succes : couleurs.risque} style={{ flex: 1 }}>
            {trajet.texte}
          </Texte>
        </View>
      ) : null}
      <View style={styles.actions}>
        {trajet?.sur ? (
          <Bouton libelle="Conduire" icone={Car} petit style={{ flex: 1 }} onPress={onConduire} />
        ) : (
          <Bouton libelle="Y aller" icone={Route} petit style={{ flex: 1 }} chargement={calcul} onPress={onTrajet} />
        )}
        <Bouton libelle={n > 1 ? `Voir les ${n} signalements` : 'En savoir plus'} petit variante="secondaire" style={{ flex: 1.3 }} onPress={() => onTout(nom ?? situation?.lieu.nom ?? '')} />
      </View>
    </>
  );
}

function Calque({ icone: Icone, libelle, actif, onPress, children }: { icone: LucideIcon; libelle: string; actif: boolean; onPress: () => void; children?: ReactNode }) {
  return (
    <Pressable
      onPress={() => {
        haptique.selection();
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: actif }}
      accessibilityLabel={libelle}
      style={styles.calque}
    >
      <Icone size={24} color={actif ? couleurs.primaire : couleurs.texteDesactive} strokeWidth={2.3} />
      <View style={{ flex: 1 }}>
        <Texte variante="corpsGras" couleur={actif ? couleurs.texte : couleurs.texteDesactive}>
          {libelle}
        </Texte>
        {children}
      </View>
      <View style={[styles.case, actif ? { backgroundColor: couleurs.primaire, borderColor: couleurs.primaire } : null]}>{actif ? <Check size={18} color={couleurs.surPrimaire} strokeWidth={3.5} /> : null}</View>
    </Pressable>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    haut: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: espace.sm, gap: espace.s },
    recherche: { flexDirection: 'row', alignItems: 'center', backgroundColor: couleurs.surface, borderRadius: rayon.rond, paddingRight: espace.xs, minHeight: 58, marginTop: espace.sm },
    champ: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: espace.sm, paddingLeft: espace.m + 4, minHeight: 58 },
    alerte: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, borderRadius: rayon.l, paddingHorizontal: espace.m, paddingVertical: espace.s, minHeight: 56 },
    marqueur: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFFFFF' },
    marqueurCause: { width: 32, height: 32, borderRadius: 9, backgroundColor: couleurs.pointNoir },
    bas: { position: 'absolute', left: espace.sm, right: espace.sm },
    flottants: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
    gros: { width: 56, height: 56, borderRadius: 28 },
    aide: { flexDirection: 'row', alignItems: 'center', gap: espace.s, backgroundColor: couleurs.primaire, borderRadius: rayon.rond, paddingHorizontal: espace.m, minHeight: 44 },
    sos: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
    fiche: { backgroundColor: couleurs.surface, borderRadius: rayon.xl, padding: espace.m, gap: espace.sm, maxWidth: 560, width: '100%', marginHorizontal: 'auto' },
    enTete: { flexDirection: 'row', alignItems: 'center', gap: espace.s, marginRight: -espace.s },
    temps: { flexDirection: 'row', alignItems: 'center', gap: espace.xs },
    ligne: { flexDirection: 'row', alignItems: 'center', gap: espace.s },
    actions: { flexDirection: 'row', gap: espace.s },
    calque: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, minHeight: 52 },
    case: { width: 30, height: 30, borderRadius: 10, borderWidth: 2, borderColor: couleurs.bordureForte, alignItems: 'center', justifyContent: 'center' },
    legende: { flexDirection: 'row', flexWrap: 'wrap', columnGap: espace.sm, rowGap: espace.xxs },
    point: { width: 12, height: 12, borderRadius: 6 },
  }),
);
