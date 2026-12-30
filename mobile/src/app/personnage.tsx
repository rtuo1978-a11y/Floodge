import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { HAUTS, PEAUX, Personnage } from '../components/Personnage';
import { Rebond } from '../components/anim';
import { Bandeau, Bouton, Ecran, EnTeteSection, Texte } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { haptique } from '../lib/haptique';
import { ecrireTraits, grade, GRADES, lireTraits, NB, type Traits } from '../lib/personnage';
import { couleurs, espace, rayon, selonMode } from '../theme';

const COIFFURES = ['Courts', 'Afro', 'Tresses', 'Locks', 'Foulard', 'Rasé', 'Chignon', 'Casquette'];
const ACCESSOIRES = ['Aucun', 'Lunettes', 'Barbe', 'Boucles'];

export default function PersonnageEcran() {
  const router = useRouter();
  const { utilisateur, rafraichir } = useAuth();
  const [t, setT] = useState<Traits>(() => lireTraits(utilisateur?.avatar, utilisateur?.nom ?? ''));
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  if (!utilisateur) return null;
  const g = grade(utilisateur.points);
  const nom = utilisateur.nom;
  const changer = (d: Partial<Traits>) => {
    haptique.selection();
    setT((x) => ({ ...x, ...d }));
  };

  async function enregistrer() {
    setEnvoi(true);
    setErreur(null);
    try {
      await api.majProfil({ avatar: ecrireTraits(t) });
      await rafraichir().catch(() => null);
      haptique.succes();
      router.back();
    } catch (e) {
      setErreur((e as Error).message);
      setEnvoi(false);
    }
  }

  const couleursRondes = (cle: 'peau' | 'haut', liste: string[], libelle: string) => (
    <View style={styles.rangee} accessibilityRole="radiogroup" accessibilityLabel={libelle}>
      {liste.map((c, i) => (
        <Pressable
          key={c}
          onPress={() => changer({ [cle]: i })}
          accessibilityRole="radio"
          accessibilityState={{ checked: t[cle] === i }}
          accessibilityLabel={`${libelle} ${i + 1}`}
          style={[styles.couleur, { backgroundColor: c, borderColor: t[cle] === i ? couleurs.primaire : couleurs.surface }]}
        >
          {t[cle] === i ? <Check size={24} color="#FFFFFF" strokeWidth={3.5} /> : null}
        </Pressable>
      ))}
    </View>
  );
  const visages = (cle: 'coiffure' | 'accessoire', noms: string[]) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: espace.s }}>
      {Array.from({ length: NB[cle] }, (_, i) => (
        <Pressable
          key={i}
          onPress={() => changer({ [cle]: i })}
          accessibilityRole="radio"
          accessibilityState={{ checked: t[cle] === i }}
          accessibilityLabel={noms[i]}
          style={[styles.visage, t[cle] === i ? { borderColor: couleurs.primaire, backgroundColor: couleurs.primaireDoux } : null]}
        >
          <Personnage nom={nom} grade={0} traits={{ ...t, [cle]: i }} taille={72} />
          <Texte variante="petitGras">{noms[i]}</Texte>
        </Pressable>
      ))}
    </ScrollView>
  );

  return (
    <Ecran enTeteSysteme pied={<View style={styles.pied}><Bouton libelle="C'est moi !" onPress={enregistrer} chargement={envoi} /></View>}>
      {erreur ? <Bandeau type="erreur" texte={erreur} /> : null}
      <View style={styles.vitrine}>
        <Rebond key={ecrireTraits(t)}>
          <Personnage nom={nom} grade={g} traits={t} badges={utilisateur.badges?.map((b) => b.badge.code)} taille={168} />
        </Rebond>
      </View>

      <EnTeteSection titre="Peau" />
      {couleursRondes('peau', PEAUX, 'Couleur de peau')}
      <EnTeteSection titre="Coiffure" />
      {visages('coiffure', COIFFURES)}
      <EnTeteSection titre="Accessoire" />
      {visages('accessoire', ACCESSOIRES)}
      <EnTeteSection titre="Haut" />
      {couleursRondes('haut', HAUTS, 'Couleur du haut')}

      <EnTeteSection titre="Vos tenues à gagner" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: espace.s }}>
        {GRADES.map((x, i) => (
          <View key={x.nom} style={[styles.visage, { width: 128, opacity: i > g ? 0.6 : 1 }]} accessible accessibilityLabel={`${x.nom}, ${x.points} points : ${x.tenue}`}>
            <Personnage nom={nom} grade={i} traits={t} taille={88} />
            <Texte variante="petitGras" style={{ textAlign: 'center' }}>
              {x.nom}
            </Texte>
            <Texte variante="petit" couleur={couleurs.texteSecondaire}>
              {i <= g ? 'Gagnée' : `${x.points} points`}
            </Texte>
          </View>
        ))}
      </ScrollView>
    </Ecran>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    vitrine: { alignItems: 'center', backgroundColor: couleurs.heros, borderRadius: rayon.xl, paddingVertical: espace.l },
    rangee: { flexDirection: 'row', flexWrap: 'wrap', gap: espace.sm },
    couleur: { width: 52, height: 52, borderRadius: 26, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
    visage: { alignItems: 'center', gap: espace.xs, padding: espace.s, borderRadius: rayon.l, borderWidth: 3, borderColor: couleurs.bordure, backgroundColor: couleurs.surface, minWidth: 96 },
    pied: { paddingHorizontal: espace.m, paddingBottom: espace.sm, paddingTop: espace.xs },
  }),
);
