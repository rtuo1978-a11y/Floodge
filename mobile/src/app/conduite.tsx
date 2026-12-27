import { useKeepAwake } from 'expo-keep-awake';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Check, CircleCheck, LocateOff, Route, TriangleExclamationPoint, Undo2, Volume2, VolumeX, WavesHorizontal, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarreProgression } from '../components/anim';
import { Texte } from '../components/ui';
import { api } from '../lib/api';
import { useFileAttente } from '../lib/fileAttente';
import { haptique } from '../lib/haptique';
import { decoderPolyline } from '../lib/position';
import { distanceRoute, eauDevant, MARGE_TRAJET_M, metres, metresDuTrajet } from '../lib/route';
import type { Point, Signalement } from '../lib/types';
import { arreterLecture, lire } from '../lib/voix';
import { espace, rayon } from '../theme';

/** Toujours sombre et très contrasté, de jour comme de nuit : on ne regarde l'écran qu'une seconde. */
const C = {
  fond: '#0B1B2B', texte: '#FFFFFF', discret: '#C3D2DF', bouton: '#1B344B',
  libre: '#2E7D32', orangeClair: '#FFB454', orange: '#C2410C', rouge: '#C62828', action: '#7CBBF0', encre: '#0B1B2B',
};
const ACTUALISER_MS = 45_000;
const ANNULER_S = 5;
const PRES_M = 400; // sous cette distance, l'écran passe à l'alerte
const DEJA_SIGNALE_M = 100;

interface Place extends Point {
  direction: number | null;
}

/**
 * Mode conduite : une information (l'eau devant moi), un geste (signaler), et tout est dit à voix haute.
 * Pas de photo ici : on ne demande pas à quelqu'un qui roule d'en prendre une.
 */
export default function ConduiteEcran() {
  useKeepAwake();
  const router = useRouter();
  const { lat, lng } = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const destination = useMemo<Point | null>(() => {
    const p = { latitude: Number(lat), longitude: Number(lng) };
    return lat && lng && Number.isFinite(p.latitude) && Number.isFinite(p.longitude) ? p : null;
  }, [lat, lng]);
  const { envoyer } = useFileAttente();

  const [ici, setIci] = useState<Place | null>(null);
  const [gps, setGps] = useState<'recherche' | 'ok' | 'refuse'>('recherche');
  const [eaux, setEaux] = useState<Signalement[]>([]);
  const [donnees, setDonnees] = useState<'chargement' | 'ok' | 'hors-ligne'>('chargement');
  const [trajet, setTrajet] = useState<Point[]>([]);
  const [infoTrajet, setInfoTrajet] = useState<{ texte: string; sur: boolean } | null>(null);
  const [voix, setVoix] = useState(true);
  const [envoiDans, setEnvoiDans] = useState<{ reste: number; ou: Point } | null>(null);
  const [retour, setRetour] = useState<string | null>(null);
  const annonces = useRef(new Set<string>());
  const mesEaux = useRef<Point[]>([]);
  const calcul = useRef({ enCours: false, evitees: '' });
  const voixActive = useRef(true);

  const dire = useCallback((texte: string) => {
    if (voixActive.current) void lire(texte);
  }, []);

  // ---------- Position en continu ----------
  useEffect(() => {
    let suivi: Location.LocationSubscription | undefined;
    let actif = true;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!actif) return;
      if (status !== 'granted') return setGps('refuse');
      const s = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 15, timeInterval: 2000 }, (p) => {
        const { latitude, longitude, heading, speed } = p.coords;
        setGps('ok');
        // À l'arrêt, la direction donnée par le GPS n'a pas de sens
        setIci({ latitude, longitude, direction: heading !== null && heading >= 0 && (speed ?? 0) > 1.5 ? heading : null });
      });
      if (actif) suivi = s;
      else s.remove();
    })().catch(() => actif && setGps('refuse'));
    return () => {
      actif = false;
      suivi?.remove();
      void arreterLecture();
    };
  }, []);

  // ---------- Rues inondées ----------
  const charger = useCallback(async () => {
    try {
      setEaux(await api.signalements({ heures: 12 }));
      setDonnees('ok');
    } catch {
      setDonnees('hors-ligne'); // on garde les derniers signalements connus
    }
  }, []);
  useEffect(() => {
    void charger();
    const m = setInterval(charger, ACTUALISER_MS);
    return () => clearInterval(m);
  }, [charger]);

  // ---------- Trajet qui évite l'eau ----------
  const calculer = useCallback(
    async (depart: Point, nouveau: boolean) => {
      if (!destination || calcul.current.enCours) return;
      calcul.current.enCours = true;
      try {
        const r = await api.itineraireSur(depart, destination);
        if (!r.recommande) {
          setInfoTrajet({ texte: 'Aucun trajet trouvé', sur: false });
          return;
        }
        setTrajet(decoderPolyline(r.recommande.polyline));
        const nom = r.recommande.description ? ` par ${r.recommande.description}` : '';
        setInfoTrajet({ texte: r.recommande.sur ? `Trajet sans eau${nom}` : `Trajet le moins inondé${nom}`, sur: r.recommande.sur });
        dire(
          r.recommande.sur
            ? `${nouveau ? 'Route inondée. Nouveau trajet' : 'Trajet sans eau'}${nom}.`
            : "Tous les trajets passent près de l'eau. Reportez votre déplacement si possible.",
        );
      } catch {
        setInfoTrajet({ texte: 'Trajet indisponible, roulez prudemment', sur: false });
      } finally {
        calcul.current.enCours = false;
      }
    },
    [destination, dire],
  );
  const positionConnue = !!ici;
  useEffect(() => {
    if (ici && destination) void calculer(ici, false);
    // Une seule fois, dès que la position est connue
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positionConnue, destination, calculer]);
  // De l'eau vient d'être signalée sur mon trajet : on cherche une autre route, une fois par nouvelle situation
  useEffect(() => {
    if (!ici || !destination || !trajet.length || donnees !== 'ok') return;
    const touchees = eaux
      .filter((e) => e.niveau !== 'FAIBLE' && metresDuTrajet(e, trajet) <= MARGE_TRAJET_M)
      .map((e) => e.id)
      .sort()
      .join();
    if (!touchees || touchees === calcul.current.evitees || !infoTrajet?.sur) return;
    calcul.current.evitees = touchees;
    void calculer(ici, true);
  }, [eaux, trajet, ici, destination, donnees, infoTrajet, calculer]);

  // ---------- Annonces ----------
  const devant = ici ? eauDevant(ici, ici.direction, eaux, trajet) : null;
  const pres = !!devant && devant.metres <= PRES_M;
  useEffect(() => {
    if (!devant) return;
    // Deux annonces par endroit : à l'approche, puis tout près
    const cle = `${devant.signalement.id}-${pres ? 'pres' : 'loin'}`;
    if (annonces.current.has(cle)) return;
    annonces.current.add(cle);
    const danger = devant.signalement.niveau === 'ELEVE';
    dire(`${danger ? 'Danger. Route inondée' : 'Eau sur la route'} à ${distanceRoute(devant.metres).replace(' m', ' mètres').replace(' km', ' kilomètres')}.${pres ? ' Faites demi-tour ou contournez.' : ''}`);
    if (pres) haptique.fort();
  }, [devant, pres, dire]);

  // ---------- Signaler d'un geste ----------
  function signaler() {
    if (!ici || envoiDans) return;
    if (mesEaux.current.some((p) => metres(p, ici) < DEJA_SIGNALE_M)) {
      setRetour('Déjà signalé ici');
      dire('Vous avez déjà signalé cet endroit.');
      return;
    }
    haptique.appui();
    setRetour(null);
    // L'endroit est celui de l'appui, pas celui où l'on sera dans 5 secondes
    setEnvoiDans({ reste: ANNULER_S, ou: { latitude: ici.latitude, longitude: ici.longitude } });
    dire('Eau signalée. Touchez pour annuler.');
  }
  useEffect(() => {
    if (!envoiDans) return;
    if (envoiDans.reste > 0) {
      const t = setTimeout(() => setEnvoiDans((e) => e && { ...e, reste: e.reste - 1 }), 1000);
      return () => clearTimeout(t);
    }
    const { ou } = envoiDans;
    setEnvoiDans(null);
    mesEaux.current.push(ou);
    envoyer({ genre: 'inondation', donnees: { ...ou, niveau: 'MODERE', description: 'Route inondée, signalée en roulant.' } })
      .then((mode) => {
        haptique.succes();
        setRetour(mode === 'envoye' ? 'Merci, les autres sont prévenus' : 'Gardé, envoyé dès le retour du réseau');
        void charger();
      })
      .catch((e: Error) => {
        mesEaux.current = mesEaux.current.filter((p) => p !== ou);
        haptique.erreur();
        setRetour(e.message);
      });
  }, [envoiDans, envoyer, charger]);
  useEffect(() => {
    if (!retour) return;
    const t = setTimeout(() => setRetour(null), 6000);
    return () => clearTimeout(t);
  }, [retour]);

  // ---------- Affichage ----------
  const etat = (() => {
    if (gps === 'refuse') return { fond: C.bouton, texte: C.texte, icone: LocateOff, gros: 'GPS bloqué', petit: 'Autorisez la localisation dans les réglages' };
    if (!ici || donnees === 'chargement') return { fond: C.bouton, texte: C.texte, icone: Route, gros: 'Un instant', petit: 'Recherche de votre position' };
    if (devant) {
      const niveau = devant.signalement.niveau;
      const fond = niveau === 'ELEVE' ? C.rouge : niveau === 'MODERE' ? C.orange : C.orangeClair;
      return {
        fond, texte: niveau === 'FAIBLE' ? C.encre : C.texte,
        icone: niveau === 'ELEVE' ? TriangleExclamationPoint : WavesHorizontal,
        gros: distanceRoute(devant.metres),
        petit: niveau === 'ELEVE' ? 'Danger, ne passez pas' : niveau === 'MODERE' ? 'Route inondée' : "Un peu d'eau, ralentissez",
      };
    }
    // Sans données à jour, on n'affirme pas que la route est libre
    if (donnees === 'hors-ligne') return { fond: C.bouton, texte: C.texte, icone: WavesHorizontal, gros: 'Pas de réseau', petit: 'Infos pas à jour, soyez prudent' };
    return { fond: C.libre, texte: C.texte, icone: CircleCheck, gros: "Pas d'eau signalée", petit: 'sur 1,5 km' };
  })();

  return (
    <SafeAreaView style={styles.ecran}>
      <StatusBar style="light" />
      <View style={styles.haut}>
        <Rond icone={X} libelle="Quitter le mode conduite" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
          <Texte variante="titre3" couleur={C.texte} style={{ textAlign: 'center' }} numberOfLines={2}>
            {infoTrajet?.texte ?? (destination ? 'Calcul du trajet' : 'Mode conduite')}
          </Texte>
        </View>
        <Rond
          icone={voix ? Volume2 : VolumeX}
          libelle={voix ? 'Couper la voix' : 'Remettre la voix'}
          onPress={() => {
            voixActive.current = !voix;
            setVoix(!voix);
            if (voix) void arreterLecture();
            else dire('Voix activée.');
          }}
        />
      </View>

      <View style={[styles.etat, { backgroundColor: etat.fond }]} accessible accessibilityLiveRegion="assertive" accessibilityLabel={`${etat.gros}. ${etat.petit}`}>
        <etat.icone size={112} color={etat.texte} strokeWidth={2} />
        <Texte variante="affiche" couleur={etat.texte} style={styles.gros} adjustsFontSizeToFit numberOfLines={2}>
          {etat.gros}
        </Texte>
        <Texte variante="titre1" couleur={etat.texte} style={{ textAlign: 'center' }}>
          {etat.petit}
        </Texte>
      </View>

      {retour ? (
        <View style={styles.retour} accessibilityLiveRegion="assertive">
          <Check size={28} color={C.texte} strokeWidth={2.6} />
          <Texte variante="titre3" couleur={C.texte} style={{ flex: 1 }}>
            {retour}
          </Texte>
        </View>
      ) : null}

      {envoiDans ? (
        <Pressable
          onPress={() => {
            haptique.selection();
            setEnvoiDans(null);
            setRetour('Annulé');
          }}
          accessibilityRole="button"
          accessibilityLabel={`Annuler le signalement, envoi dans ${envoiDans.reste} secondes`}
          style={({ pressed }) => [styles.signaler, { backgroundColor: C.bouton, opacity: pressed ? 0.8 : 1 }]}
        >
          <Undo2 size={48} color={C.texte} strokeWidth={2.4} />
          <Texte variante="affiche" couleur={C.texte}>
            Annuler
          </Texte>
          <View style={{ alignSelf: 'stretch', paddingHorizontal: espace.xl }}>
            <BarreProgression valeur={1 - envoiDans.reste / ANNULER_S} couleur={C.action} fond={C.fond} />
          </View>
        </Pressable>
      ) : (
        <Pressable
          onPress={signaler}
          disabled={!ici}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ici }}
          accessibilityLabel="Signaler de l'eau ici"
          style={({ pressed }) => [styles.signaler, { backgroundColor: ici ? C.action : C.bouton, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
        >
          <WavesHorizontal size={64} color={ici ? C.encre : C.discret} strokeWidth={2.4} />
          <Texte variante="affiche" couleur={ici ? C.encre : C.discret}>
            Eau ici
          </Texte>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

function Rond({ icone: Icone, libelle, onPress }: { icone: typeof X; libelle: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={libelle} style={({ pressed }) => [styles.rond, { opacity: pressed ? 0.7 : 1 }]}>
      <Icone size={32} color={C.texte} strokeWidth={2.4} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: C.fond, padding: espace.m, gap: espace.m },
  haut: { flexDirection: 'row', alignItems: 'center', gap: espace.s },
  rond: { width: 64, height: 64, borderRadius: rayon.rond, backgroundColor: C.bouton, alignItems: 'center', justifyContent: 'center' },
  etat: { flex: 1, borderRadius: rayon.xl, alignItems: 'center', justifyContent: 'center', padding: espace.m, gap: espace.s },
  gros: { fontSize: 60, lineHeight: 68, textAlign: 'center' },
  retour: { flexDirection: 'row', alignItems: 'center', gap: espace.s, paddingHorizontal: espace.s },
  signaler: { height: 200, borderRadius: rayon.xl, alignItems: 'center', justifyContent: 'center', gap: espace.s },
});
