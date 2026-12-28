import { useRouter } from 'expo-router';
import { Mic, Send, Square, Volume2, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Platform, Pressable, StyleSheet, TextInput, View, type TextStyle } from 'react-native';
import { Apparition, useMouvementReduit } from '../../components/anim';
import { DefileConseils } from '../../components/DefileConseils';
import { GlisserUrgence } from '../../components/GlisserUrgence';
import { Personnage } from '../../components/Personnage';
import { Bandeau, BoutonIcone, Ecran, Squelette, Texte } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useDictee } from '../../lib/dictee';
import type { Conseil, MomentConseil } from '../../lib/types';
import { arreterLecture, lire } from '../../lib/voix';
import { couleurs, espace, ombre, rayon, selonMode, typo } from '../../theme';

type Msg = { role: 'user' | 'assistant'; content: string; erreur?: boolean };

/** Une seule question, écrite ou parlée ; dessous, des conseils en images ; en bas, l'urgence. */
export default function ConseilsEcran() {
  const router = useRouter();
  const { utilisateur } = useAuth();
  const [conseils, setConseils] = useState<Conseil[] | null>(null);
  const [danger, setDanger] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [texte, setTexte] = useState('');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [attente, setAttente] = useState(false);
  const dictee = useDictee(setTexte, (t) => void demander(t, true));

  useEffect(() => {
    api
      .conseils()
      .then(setConseils)
      .catch((e: Error) => setErreur(e.message));
    api
      .alertes()
      .then((a) => setDanger(a.some((x) => x.niveau === 'DANGER' || x.niveau === 'RISQUE')))
      .catch(() => null);
    return () => void arreterLecture();
  }, []);

  // Alerte en cours : les gestes « pendant » passent devant ; sinon, la préparation
  const ordonnes = useMemo(() => {
    const ordre: MomentConseil[] = danger ? ['PENDANT', 'APRES', 'AVANT'] : ['AVANT', 'PENDANT', 'APRES'];
    return conseils && [...conseils].sort((a, b) => ordre.indexOf(a.moment) - ordre.indexOf(b.moment));
  }, [conseils, danger]);

  async function demander(question: string, parlee = false) {
    const q = question.trim();
    if (!q || attente) return;
    const suite: Msg[] = [...messages.filter((m) => !m.erreur), { role: 'user', content: q }];
    setMessages(suite);
    setTexte('');
    setAttente(true);
    try {
      const r = await api.discuter(suite.slice(-10).map(({ role, content }) => ({ role, content })));
      setMessages([...suite, { role: 'assistant', content: r.reponse }]);
      if (parlee) void lire(r.reponse); // question posée à voix haute : réponse à voix haute
    } catch {
      setMessages([...suite, { role: 'assistant', content: "Je n'arrive pas à répondre : vérifiez le réseau et réessayez. En cas de danger, appelez le 180.", erreur: true }]);
    } finally {
      setAttente(false);
    }
  }

  const enDiscussion = messages.length > 0;
  return (
    <Ecran titre="Conseils" pied={<GlisserUrgence onOuvrir={() => router.push('/sos')} />}>
      {erreur ? <Bandeau type="erreur" texte={erreur} /> : null}

      <View style={styles.accueil}>
        <Personnage nom="FlowManage" avatar="0-6-1-0" grade={2} taille={72} />
        <View style={styles.bulleAccueil}>
          <View style={styles.pointe} />
          <Texte variante="titre2" couleur={couleurs.titre} accessibilityRole="header">
            {'Comment pouvons-nous vous aider\u00a0?'}
          </Texte>
        </View>
      </View>

      <View style={[styles.saisie, ombre.moyenne]}>
        <TextInput
          style={[typo.corps, styles.champ, Platform.OS === 'web' ? ({ outlineWidth: 0, outlineStyle: 'none' } as unknown as TextStyle) : null]}
          value={texte}
          onChangeText={setTexte}
          placeholder={dictee.ecoute ? 'Je vous écoute…' : 'Écrivez ou parlez'}
          placeholderTextColor={couleurs.texteSecondaire}
          accessibilityLabel="Votre question"
          onSubmitEditing={() => void demander(texte)}
          returnKeyType="send"
          maxLength={500}
        />
        {texte.trim() && !dictee.ecoute ? (
          <RondAction icone={Send} libelle="Envoyer ma question" onPress={() => void demander(texte)} />
        ) : (
          <RondAction icone={dictee.ecoute ? Square : Mic} libelle={dictee.ecoute ? "Arrêter l'écoute" : 'Parler au micro'} onPress={() => void dictee.basculer()} actif={dictee.ecoute} />
        )}
      </View>
      {dictee.message ? (
        <Texte variante="petit" couleur={couleurs.erreur} style={{ marginTop: espace.s, textAlign: 'center' }} accessibilityLiveRegion="polite">
          {dictee.message}
        </Texte>
      ) : null}

      {enDiscussion ? (
        <View style={{ marginTop: espace.m, gap: espace.sm }} accessibilityLiveRegion="polite">
          {messages.map((m, i) => (
            <Apparition key={i}>
              {m.role === 'user' ? (
                <View style={styles.ligneMoi}>
                  <View style={[styles.bulle, styles.bulleMoi]}>
                    <Texte variante="corps" couleur={couleurs.surPrimaire}>
                      {m.content}
                    </Texte>
                  </View>
                  <Personnage nom={utilisateur?.nom ?? ''} avatar={utilisateur?.avatar} points={utilisateur?.points} taille={40} />
                </View>
              ) : (
                <View style={[styles.bulle, styles.bulleReponse]}>
                  <Texte variante="corps">{m.content}</Texte>
                  <Pressable onPress={() => lire(m.content)} accessibilityRole="button" accessibilityLabel="Écouter la réponse" style={styles.ecouter}>
                    <Volume2 size={20} color={couleurs.primaire} strokeWidth={2.4} />
                    <Texte variante="petitGras" couleur={couleurs.primaire}>
                      Écouter
                    </Texte>
                  </Pressable>
                </View>
              )}
            </Apparition>
          ))}
          {attente ? <ActivityIndicator color={couleurs.primaire} style={{ alignSelf: 'flex-start', margin: espace.m }} accessibilityLabel="Réponse en cours" /> : null}
          <View style={{ alignItems: 'center' }}>
            <BoutonIcone
              icone={X}
              libelle="Fermer et revoir les conseils"
              onPress={() => {
                void arreterLecture();
                setMessages([]);
              }}
            />
          </View>
        </View>
      ) : (
        <View style={{ marginTop: espace.m }}>{ordonnes ? <DefileConseils conseils={ordonnes} /> : erreur ? null : <Squelette hauteur={330} />}</View>
      )}
    </Ecran>
  );
}

/** Bouton rond du champ ; il bat pendant l'écoute. */
function RondAction({ icone: Icone, libelle, onPress, actif = false }: { icone: typeof Mic; libelle: string; onPress: () => void; actif?: boolean }) {
  const reduit = useMouvementReduit();
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!actif || reduit) return v.setValue(1);
    const b = Animated.loop(
      Animated.sequence([Animated.timing(v, { toValue: 1.35, duration: 600, useNativeDriver: true }), Animated.timing(v, { toValue: 1, duration: 600, useNativeDriver: true })]),
    );
    b.start();
    return () => b.stop();
  }, [actif, reduit, v]);
  return (
    <View>
      {actif ? <Animated.View style={[styles.rond, StyleSheet.absoluteFill, { backgroundColor: couleurs.eauClaire, opacity: 0.45, transform: [{ scale: v }] }]} /> : null}
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={libelle} style={({ pressed }) => [styles.rond, { backgroundColor: pressed ? couleurs.primairePresse : couleurs.primaire }]}>
        <Icone size={26} color={couleurs.surPrimaire} strokeWidth={2.5} />
      </Pressable>
    </View>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    accueil: { flexDirection: 'row', alignItems: 'center', gap: espace.m, marginBottom: espace.sm },
    bulleAccueil: { flex: 1, backgroundColor: couleurs.surface, borderRadius: rayon.l, padding: espace.sm, paddingHorizontal: espace.m },
    pointe: { position: 'absolute', left: -7, top: '50%', width: 16, height: 16, borderRadius: 3, backgroundColor: couleurs.surface, transform: [{ rotate: '45deg' }] },
    saisie: { flexDirection: 'row', alignItems: 'center', backgroundColor: couleurs.surface, borderRadius: rayon.rond, borderWidth: 3, borderColor: couleurs.eauClaire, padding: 5, paddingLeft: espace.m + 4 },
    champ: { flex: 1, minWidth: 0, color: couleurs.texte, minHeight: 48, paddingVertical: espace.s },
    rond: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
    ligneMoi: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'flex-end', gap: espace.s },
    bulle: { borderRadius: rayon.l, paddingHorizontal: espace.m, paddingVertical: espace.sm },
    bulleMoi: { backgroundColor: couleurs.primaire, borderBottomRightRadius: 6, maxWidth: '80%' },
    bulleReponse: { backgroundColor: couleurs.surface, borderTopLeftRadius: 6, marginRight: espace.l },
    ecouter: { flexDirection: 'row', alignItems: 'center', gap: espace.xs, minHeight: 44, alignSelf: 'flex-start' },
  }),
);
