/** Tout ce qu'on sait d'un endroit : météo sur l'eau en haut, situation dans la feuille blanche. Sert à l'accueil et à la page d'un lieu. */
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ilYa } from '../lib/format';
import type { useLieu } from '../lib/lieu';
import { couleurs, espace, ombre, placeBarre, rayon, selonMode } from '../theme';
import { FondEau, Jours, MeteoMaintenant, PluieHeures } from './Meteo';
import { SignalementsProches, Verdict, Vigilances } from './Situation';
import { Bandeau, Squelette, Texte } from './ui';

export function FicheLieu({
  donnees: { meteo, situation, erreur, chargement, recharger },
  haut,
  bas,
  complet = false,
  onglets = false,
}: {
  donnees: ReturnType<typeof useLieu>;
  haut: ReactNode;
  bas?: ReactNode;
  /** Page d'un lieu : tous les signalements et les cinq prochains jours */
  complet?: boolean;
  onglets?: boolean;
}) {
  const router = useRouter();
  const marges = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: couleurs.fond }}
      contentContainerStyle={{ paddingBottom: onglets ? placeBarre(marges.bottom) + espace.m : marges.bottom + espace.xl }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={chargement && !!situation} onRefresh={recharger} tintColor="#FFFFFF" progressViewOffset={marges.top} />}
    >
      <FondEau style={{ paddingTop: marges.top + espace.sm, paddingHorizontal: espace.m, paddingBottom: 64 }}>
        {haut}
        <View style={{ minHeight: 236, justifyContent: 'center', marginTop: espace.s }}>
          {meteo ? (
            <MeteoMaintenant meteo={meteo} />
          ) : (
            <Texte variante="corps" couleur={couleurs.surEauDoux} style={{ textAlign: 'center' }}>
              {chargement || !situation ? 'Lecture du ciel…' : 'Météo indisponible pour le moment.'}
            </Texte>
          )}
        </View>
      </FondEau>

      <View style={styles.feuille}>
        {erreur ? <Bandeau type="erreur" texte={erreur} onPress={recharger} /> : null}
        {situation ? (
          <View style={[styles.bloc, ombre.faible]}>
            <Verdict s={situation} />
            <SignalementsProches s={situation} max={complet ? 10 : 2} onOuvrir={(id) => router.push(`/signalement/${id}`)} />
          </View>
        ) : erreur ? null : (
          <Squelette hauteur={112} />
        )}
        {situation ? <Vigilances s={situation} /> : null}

        {bas}

        {meteo ? (
          <View style={[styles.bloc, ombre.faible, { padding: espace.m, gap: espace.sm }]}>
            <Texte variante="titre3" accessibilityRole="header">
              Pluie, heure par heure
            </Texte>
            <PluieHeures meteo={meteo} nombre={complet ? 24 : 12} />
          </View>
        ) : null}
        {meteo && complet ? (
          <View style={[styles.bloc, ombre.faible, { paddingHorizontal: espace.m, paddingVertical: espace.s }]}>
            <Jours meteo={meteo} />
          </View>
        ) : null}

        {situation ? (
          <Texte variante="legende" couleur={couleurs.texteSecondaire} style={styles.sources}>
            {[
              `Mis à jour ${ilYa(situation.actualiseLe)}.`,
              situation.station ? `Pluie mesurée à ${situation.station.nom} (${situation.station.source}) : ${situation.station.pluieMm} mm en ${situation.station.periodeH} h.` : null,
              meteo ? `Météo : ${meteo.source}.` : null,
              situation.sodexam.aJour ? 'Vigilances : SODEXAM.' : 'Vigilances SODEXAM non reçues, suivez aussi leurs bulletins.',
            ]
              .filter(Boolean)
              .join(' ')}
          </Texte>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    feuille: { marginTop: -34, borderTopLeftRadius: 34, borderTopRightRadius: 34, backgroundColor: couleurs.fond, padding: espace.m, gap: espace.sm },
    bloc: { backgroundColor: couleurs.surface, borderRadius: rayon.xl, padding: espace.s, paddingHorizontal: espace.s },
    sources: { textAlign: 'center', paddingHorizontal: espace.m, marginTop: espace.xs },
  }),
);
