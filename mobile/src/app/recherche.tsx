import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { ArrowLeft, Clock, LocateFixed, MapPin, Search, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type TextStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bandeau, Bouton, BoutonIcone, EtatVide, Texte } from '../components/ui';
import { api } from '../lib/api';
import { positionActuelle } from '../lib/position';
import type { Lieu } from '../lib/types';
import { couleurs, espace, ombre, rayon, selonMode, typo } from '../theme';

const MEMOIRE = 'flowmanage.recherches';
const COMMUNES = ['Yopougon', 'Cocody', 'Abobo', 'Adjamé', 'Marcory', 'Koumassi', 'Treichville', 'Port-Bouët', 'Bingerville'];

/** Chercher un quartier, une rue, un marché : les quartiers sortent pendant la frappe, les adresses à la validation. */
export default function RechercheEcran() {
  const router = useRouter();
  const [texte, setTexte] = useState('');
  const [resultats, setResultats] = useState<Lieu[] | null>(null);
  const [cherchees, setCherchees] = useState(false); // la recherche complète a répondu
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recents, setRecents] = useState<Lieu[]>([]);
  const tour = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(MEMOIRE)
      .then((v) => v && setRecents(JSON.parse(v) as Lieu[]))
      .catch(() => null);
  }, []);

  async function chercher(q: string, rapide: boolean) {
    const n = ++tour.current;
    setErreur(null);
    if (!rapide) setAttente(true);
    try {
      const r = await api.chercherLieu(q, rapide);
      if (n !== tour.current) return;
      setResultats(r);
      setCherchees(!rapide);
    } catch (e) {
      if (n === tour.current && !rapide) setErreur((e as Error).message);
    } finally {
      if (n === tour.current) setAttente(false);
    }
  }

  const q = texte.trim();
  useEffect(() => {
    setCherchees(false);
    if (q.length < 2) {
      tour.current++;
      setResultats(null);
      return;
    }
    const t = setTimeout(() => void chercher(q, true), 250);
    return () => clearTimeout(t);
  }, [q]);

  function ouvrir(l: Lieu) {
    const liste = [l, ...recents.filter((r) => r.nom !== l.nom || r.detail !== l.detail)].slice(0, 5);
    void AsyncStorage.setItem(MEMOIRE, JSON.stringify(liste)).catch(() => null);
    router.dismissTo({ pathname: '/carte', params: { lat: String(l.latitude), lng: String(l.longitude), nom: l.nom } });
  }

  async function ici() {
    setErreur(null);
    setAttente(true);
    const p = await positionActuelle().catch(() => null);
    setAttente(false);
    if (p) router.dismissTo({ pathname: '/carte', params: { lat: String(p.latitude), lng: String(p.longitude), nom: '' } });
    else setErreur('Position introuvable. Activez la localisation du téléphone.');
  }

  const valider = () => q.length >= 2 && void chercher(q, false);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: couleurs.fond }}>
      <View style={[styles.barre, ombre.moyenne]}>
        <BoutonIcone icone={ArrowLeft} libelle="Retour" variante="transparent" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <TextInput
          autoFocus
          value={texte}
          onChangeText={setTexte}
          onSubmitEditing={valider}
          returnKeyType="search"
          placeholder="Quartier, rue, marché…"
          placeholderTextColor={couleurs.texteDesactive}
          accessibilityLabel="Chercher un endroit"
          maxLength={80}
          style={[typo.corps, styles.champ, Platform.OS === 'web' ? ({ outlineWidth: 0, outlineStyle: 'none' } as unknown as TextStyle) : null]}
        />
        {texte ? <BoutonIcone icone={X} libelle="Effacer" variante="transparent" onPress={() => setTexte('')} /> : null}
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.contenu}>
        {erreur ? <Bandeau type="erreur" texte={erreur} /> : null}
        {!q ? (
          <>
            <Ligne icone={LocateFixed} nom="Ma position" detail="Ce qui se passe autour de moi" onPress={() => void ici()} />
            {recents.map((l) => (
              <Ligne key={`${l.nom}${l.detail}`} icone={Clock} nom={l.nom} detail={l.detail} onPress={() => ouvrir(l)} />
            ))}
            <Texte variante="titre3" style={{ marginTop: espace.l, marginBottom: espace.sm }}>
              Communes
            </Texte>
            <View style={styles.communes}>
              {COMMUNES.map((c) => (
                <Pressable key={c} accessibilityRole="button" onPress={() => { setTexte(c); void chercher(c, false); }} style={({ pressed }) => [styles.commune, pressed ? { opacity: 0.6 } : null]}>
                  <Texte variante="petitGras" couleur={couleurs.primaire}>
                    {c}
                  </Texte>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <>
            {resultats?.map((l) => <Ligne key={`${l.nom}${l.detail}${l.latitude}`} icone={MapPin} nom={l.nom} detail={l.detail} onPress={() => ouvrir(l)} />)}
            {attente ? <ActivityIndicator color={couleurs.primaire} style={{ margin: espace.l }} accessibilityLabel="Recherche en cours" /> : null}
            {cherchees && !resultats?.length ? <EtatVide icone={Search} titre="Endroit introuvable" texte="Essayez le nom du quartier ou de la commune, ou touchez l’endroit sur la carte." /> : null}
            {!cherchees && !attente && q.length >= 2 ? <Bouton libelle={`Chercher « ${q} » partout`} icone={Search} variante="secondaire" onPress={valider} style={{ marginTop: espace.s }} /> : null}
          </>
        )}
        <Texte variante="legende" couleur={couleurs.texteDesactive} style={{ textAlign: 'center', marginTop: espace.l }}>
          Adresses : © OpenStreetMap
        </Texte>
      </ScrollView>
    </SafeAreaView>
  );
}

function Ligne({ icone: Icone, nom, detail, onPress }: { icone: LucideIcon; nom: string; detail: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={[nom, detail].filter(Boolean).join(', ')} style={({ pressed }) => [styles.ligne, pressed ? { opacity: 0.6 } : null]}>
      <View style={styles.rond}>
        <Icone size={22} color={couleurs.primaire} strokeWidth={2.3} />
      </View>
      <View style={{ flex: 1 }}>
        <Texte variante="corpsGras" numberOfLines={1}>
          {nom}
        </Texte>
        {detail ? (
          <Texte variante="petit" couleur={couleurs.texteSecondaire} numberOfLines={1}>
            {detail}
          </Texte>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    barre: { flexDirection: 'row', alignItems: 'center', margin: espace.m, marginBottom: espace.s, backgroundColor: couleurs.surface, borderRadius: rayon.rond, paddingHorizontal: espace.xs, minHeight: 58 },
    champ: { flex: 1, minWidth: 0, color: couleurs.texte, minHeight: 50 },
    contenu: { padding: espace.m, paddingTop: espace.s },
    ligne: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, minHeight: 68 },
    rond: { width: 46, height: 46, borderRadius: 23, backgroundColor: couleurs.primaireDoux, alignItems: 'center', justifyContent: 'center' },
    communes: { flexDirection: 'row', flexWrap: 'wrap', gap: espace.s },
    commune: { minHeight: 48, justifyContent: 'center', paddingHorizontal: espace.m, borderRadius: rayon.rond, backgroundColor: couleurs.surface },
  }),
);
