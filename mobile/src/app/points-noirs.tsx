import { useFocusEffect, useRouter } from 'expo-router';
import { Construction, Recycle } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Apparition, BarreProgression, useCompteur } from '../components/anim';
import { CarteCause } from '../components/CarteCause';
import { Vagues } from '../components/Eau';
import { Bandeau, Bouton, Ecran, EtatVide, Segments, Squelette, Texte } from '../components/ui';
import { api } from '../lib/api';
import { nombre } from '../lib/format';
import { haptique } from '../lib/haptique';
import type { BilanCauses, Cause } from '../lib/types';
import { couleurs, espace, ombre, rayon, selonMode } from '../theme';

/** Points noirs : ce qui a été signalé, ce qui a été nettoyé, et mes propres signalements. */
export default function PointsNoirsEcran() {
  const router = useRouter();
  const [bilan, setBilan] = useState<BilanCauses | null>(null);
  const [toutes, setToutes] = useState<Cause[] | null>(null);
  const [miennes, setMiennes] = useState<Cause[]>([]);
  const [vue, setVue] = useState<'miens' | 'ouverts' | 'traites'>('miens');
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const [b, t, m] = await Promise.all([api.bilanCauses(), api.causes(), api.mesCauses()]);
      setBilan(b);
      setToutes(t);
      setMiennes(m);
      setErreur(null);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setChargement(false);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );

  const liste = vue === 'miens' ? miennes : (toutes ?? []).filter((c) => (vue === 'traites') === (c.statut === 'TRAITE'));

  return (
    <Ecran enTeteSysteme onRafraichir={charger} rafraichissement={chargement && !!toutes}>
      {erreur ? <Bandeau type="erreur" texte={erreur} onPress={charger} /> : null}
      <Bilan bilan={bilan} />
      <View style={{ marginVertical: espace.m }}>
        <Segments
          options={[
            { cle: 'miens' as const, libelle: 'Les miens' },
            { cle: 'ouverts' as const, libelle: 'À traiter' },
            { cle: 'traites' as const, libelle: 'Traités' },
          ]}
          valeur={vue}
          onChange={(v) => {
            haptique.selection();
            setVue(v);
          }}
        />
      </View>
      {!toutes && !erreur ? [0, 1, 2].map((i) => <Squelette key={i} hauteur={116} />) : null}
      {toutes && !liste.length ? (
        <EtatVide
          icone={Construction}
          titre={vue === 'miens' ? 'Aucun point noir signalé' : vue === 'traites' ? 'Rien de traité pour le moment' : 'Aucun point noir en attente'}
          texte={vue === 'miens' ? "Un caniveau bouché près de chez vous ? Photographiez-le avant la prochaine pluie." : undefined}
          action={vue === 'miens' ? <Bouton libelle="Signaler un point noir" icone={Construction} onPress={() => router.push('/signaler')} /> : undefined}
        />
      ) : null}
      {liste.map((c, i) => (
        <Apparition key={`${vue}-${c.id}`} index={i}>
          <CarteCause cause={c} onPress={() => router.push(`/cause/${c.id}`)} />
        </Apparition>
      ))}
    </Ecran>
  );
}

function Bilan({ bilan }: { bilan: BilanCauses | null }) {
  const traites = useCompteur(bilan?.traites ?? 0);
  const kg = useCompteur(bilan?.plastiqueKg ?? 0);
  const total = bilan?.signales ?? 0;
  return (
    <View
      style={[styles.bilan, ombre.moyenne]}
      accessible
      accessibilityLabel={
        bilan ? `${bilan.traites} points noirs traités sur ${total}. ${nombre(bilan.plastiqueKg)} kilos de plastique retirés de l'eau.` : 'Chargement du bilan'
      }
    >
      <View style={styles.vague} pointerEvents="none">
        <Vagues hauteur={90} couleur={couleurs.herosEau} opacite={0.65} dureeMs={7000} sens={-1} />
        <View style={[StyleSheet.absoluteFill, { top: 22 }]}>
          <Vagues hauteur={70} couleur={couleurs.herosTurquoise} opacite={0.75} />
        </View>
      </View>
      <View style={styles.chiffre}>
        <Texte variante="affiche" couleur={couleurs.surFonce} style={{ fontSize: 56, lineHeight: 64 }}>
          {nombre(traites)}
        </Texte>
        <Texte variante="corps" couleur={couleurs.surFonce} style={{ flex: 1, paddingBottom: espace.s }}>
          {total ? `point${bilan!.traites > 1 ? 's' : ''} noir${bilan!.traites > 1 ? 's' : ''} traité${bilan!.traites > 1 ? 's' : ''} sur ${total}` : 'point noir traité'}
        </Texte>
      </View>
      <BarreProgression valeur={total ? bilan!.traites / total : 0} couleur={couleurs.surFonce} fond={couleurs.voileClairFort} />
      <View style={styles.plastique}>
        <Recycle size={22} color={couleurs.surFonce} />
        <Texte variante="corpsGras" couleur={couleurs.surFonce} style={{ flex: 1 }}>
          {nombre(kg)} kg de plastique retirés et triés
        </Texte>
      </View>
    </View>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    bilan: { backgroundColor: couleurs.heros, borderRadius: rayon.xl, padding: espace.l, paddingBottom: espace.m, overflow: 'hidden' },
    vague: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 72 },
    chiffre: { flexDirection: 'row', alignItems: 'flex-end', gap: espace.sm, marginBottom: espace.sm },
    plastique: { flexDirection: 'row', alignItems: 'center', gap: espace.s, marginTop: espace.xl },
  }),
);
