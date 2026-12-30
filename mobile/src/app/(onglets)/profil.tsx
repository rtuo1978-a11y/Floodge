import { useFocusEffect, useRouter } from 'expo-router';
import { ChevronRight, Construction, Eye, HardHat, LifeBuoy, Lightbulb, LogOut, Medal, Megaphone, Pencil, Trophy } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Apparition, BarreProgression } from '../../components/anim';
import { Medaille } from '../../components/Badge';
import { FondEau } from '../../components/Meteo';
import { Personnage } from '../../components/Personnage';
import { BoutonTheme, Bouton, Carte, EnTeteSection, EtatVide, LigneListe, PastilleNiveau, styles as ui, Texte } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ilYa, rang, STATUTS_SIGNALEMENT } from '../../lib/format';
import { haptique } from '../../lib/haptique';
import { grade, GRADES } from '../../lib/personnage';
import type { Classement, MonBadge, Signalement } from '../../lib/types';
import { couleurs, espace, ombre, placeBarre, rayon, selonMode } from '../../theme';

const ROLES: Record<string, string> = {
  CITOYEN: 'Citoyen',
  SECOURISTE: 'Secouriste',
  AUTORITE: 'Autorité',
  ADMIN: 'Administrateur',
  PARTENAIRE: 'Partenaire',
};
const fleche = () => <ChevronRight size={20} color={couleurs.texteDesactive} />;

/** Profil : mon personnage et ses badges, ce qu'il me reste à gagner, le classement. */
export default function ProfilEcran() {
  const router = useRouter();
  const marges = useSafeAreaInsets();
  const { utilisateur, rafraichir, deconnecter } = useAuth();
  const [classement, setClassement] = useState<Classement | null>(null);
  const [mesSignalements, setMesSignalements] = useState<Signalement[]>([]);
  const [badges, setBadges] = useState<MonBadge[]>([]);
  const [choisi, setChoisi] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      // Les badges d'abord : le serveur attribue ceux qui sont dus, le profil les reçoit ensuite
      const b = await api.mesBadges();
      setBadges(b);
      const [, c, s] = await Promise.all([rafraichir(), api.classement(), api.mesSignalements()]);
      setClassement(c);
      setMesSignalements(s);
    } catch {
      /* hors ligne : on garde l'affichage précédent */
    }
  }, [rafraichir]);

  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );

  if (!utilisateur) return null;
  const role = utilisateur.role;
  const g = grade(utilisateur.points);
  const suivant = GRADES[g + 1];
  const codes = utilisateur.badges?.map((b) => b.badge.code) ?? [];
  const gagnes = badges.filter((b) => b.obtenuLe).length;
  // Le badge le plus proche d'être gagné
  const prochain = badges.filter((b) => !b.obtenuLe && b.code !== 'MEILLEUR_CITOYEN').sort((x, y) => y.valeur / y.cible - x.valeur / x.cible || x.cible - y.cible)[0];
  const montre = badges.find((b) => b.code === choisi) ?? prochain;
  const lignes = classement?.classement ?? [];
  const moi = lignes.find((c) => c.userId === utilisateur.id);
  const podium = [...lignes.slice(0, 3), ...(moi && moi.rang > 3 ? [moi] : [])];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: couleurs.fond }} contentContainerStyle={{ paddingBottom: placeBarre(marges.bottom) + espace.m }} showsVerticalScrollIndicator={false}>
      <FondEau style={{ paddingTop: marges.top + espace.sm, paddingHorizontal: espace.m, paddingBottom: 56 }}>
        <View style={ui.entre}>
          <Texte variante="titre2" couleur="#FFFFFF" accessibilityRole="header">
            Mon profil
          </Texte>
          <BoutonTheme />
        </View>
        <View style={styles.presentation}>
          <Pressable onPress={() => router.push('/personnage')} accessibilityRole="button" accessibilityLabel="Changer mon personnage">
            <Personnage nom={utilisateur.nom} avatar={utilisateur.avatar} points={utilisateur.points} badges={codes} taille={148} />
            <View style={styles.crayon}>
              <Pencil size={18} color={couleurs.primaireFonce} strokeWidth={2.6} />
            </View>
          </Pressable>
          <Texte variante="titre1" couleur="#FFFFFF" style={{ textAlign: 'center', marginTop: espace.xl }}>
            {utilisateur.nom}
          </Texte>
          <Texte variante="petit" couleur={couleurs.surEauDoux} style={{ textAlign: 'center' }}>
            {[GRADES[g].nom, role === 'CITOYEN' ? null : (utilisateur.organisation?.nom ?? ROLES[role]), utilisateur.commune].filter(Boolean).join(', ')}
          </Texte>
        </View>
        <View style={styles.stats}>
          {[
            { valeur: String(utilisateur.points), libelle: 'points' },
            { valeur: badges.length ? `${gagnes}/${badges.length}` : String(codes.length), libelle: 'badges' },
            { valeur: moi ? rang(moi.rang) : '–', libelle: 'ce mois-ci' },
          ].map((s) => (
            <View key={s.libelle} style={styles.stat}>
              <Texte variante="titre2" couleur="#FFFFFF">
                {s.valeur}
              </Texte>
              <Texte variante="petit" couleur={couleurs.surEauDoux}>
                {s.libelle}
              </Texte>
            </View>
          ))}
        </View>
      </FondEau>

      <View style={styles.feuille}>
        {badges.length ? (
          <Apparition>
            <View style={[styles.bloc, ombre.faible]}>
              <View style={styles.grille}>
                {badges.map((b) => {
                  const actif = montre?.code === b.code;
                  return (
                    <Pressable
                      key={b.code}
                      onPress={() => {
                        haptique.selection();
                        setChoisi(b.code);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: actif }}
                      accessibilityLabel={`${b.nom}, ${b.obtenuLe ? 'gagné' : `${b.valeur} sur ${b.cible}`}. ${b.description}`}
                      style={[styles.badge, actif ? { backgroundColor: couleurs.primaireDoux } : null]}
                    >
                      <Medaille code={b.code} taille={66} gagnee={!!b.obtenuLe} />
                      {b.fois > 1 ? (
                        <View style={styles.fois}>
                          <Texte variante="legende" couleur="#FFFFFF">
                            ×{b.fois}
                          </Texte>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
              {montre ? (
                <View style={styles.detail} accessibilityLiveRegion="polite">
                  <Texte variante="titre3">{montre.nom}</Texte>
                  <Texte variante="petit" couleur={couleurs.texteSecondaire}>
                    {montre.description}
                  </Texte>
                  {montre.obtenuLe ? (
                    <Texte variante="petitGras" couleur={couleurs.succes}>
                      Gagné le {new Date(montre.obtenuLe).toLocaleDateString('fr-FR')}
                    </Texte>
                  ) : (
                    <View style={[ui.ligne, { marginTop: espace.xs }]}>
                      <View style={{ flex: 1 }}>
                        <BarreProgression valeur={montre.valeur / montre.cible} />
                      </View>
                      <Texte variante="petitGras">
                        {montre.valeur}/{montre.cible}
                      </Texte>
                    </View>
                  )}
                </View>
              ) : null}
            </View>
          </Apparition>
        ) : null}

        {suivant ? (
          <Pressable onPress={() => router.push('/personnage')} accessibilityRole="button" accessibilityLabel={`Prochaine tenue : ${suivant.tenue}, encore ${suivant.points - utilisateur.points} points`} style={[styles.bloc, styles.tenue, ombre.faible]}>
            <Personnage nom={utilisateur.nom} avatar={utilisateur.avatar} grade={g + 1} taille={60} />
            <View style={{ flex: 1, gap: espace.xs }}>
              <Texte variante="corpsGras">Prochaine tenue : {suivant.tenue.toLowerCase()}</Texte>
              <BarreProgression valeur={(utilisateur.points - GRADES[g].points) / (suivant.points - GRADES[g].points)} />
              <Texte variante="petit" couleur={couleurs.texteSecondaire}>
                Encore {suivant.points - utilisateur.points} points
              </Texte>
            </View>
          </Pressable>
        ) : null}

      {role !== 'CITOYEN' ? (
        <>
          <EnTeteSection titre="Mon espace" />
          <Carte style={{ padding: 0 }}>
            {utilisateur.organisation ? (
              <LigneListe
                icone={HardHat}
                titre="Espace partenaire"
                sousTitre={utilisateur.organisation.nom}
                onPress={() => router.push('/partenaire')}
                droite={fleche()}
              />
            ) : null}
            {utilisateur.organisation && role !== 'PARTENAIRE' ? <View style={ui.separateur} /> : null}
            {role === 'AUTORITE' || role === 'ADMIN' ? (
              <>
                <LigneListe
                  icone={Megaphone}
                  titre="Espace autorités"
                  sousTitre="Publier les alertes, vérifier les signalements"
                  onPress={() => router.push('/autorite')}
                  droite={fleche()}
                />
                <View style={ui.separateur} />
              </>
            ) : null}
            {role !== 'PARTENAIRE' ? (
              <LigneListe
                icone={LifeBuoy}
                titre="Espace secours"
                sousTitre="Demandes SOS en cours"
                couleurIcone={couleurs.danger}
                fondIcone={couleurs.sosDoux}
                onPress={() => router.push('/secours')}
                droite={fleche()}
              />
            ) : null}
          </Carte>
        </>
      ) : null}

        <EnTeteSection titre="Meilleurs citoyens du mois" />
        <Carte style={{ paddingVertical: espace.xs }}>
          {podium.length ? (
            podium.map((c) => {
              const cEstMoi = c.userId === utilisateur.id;
              const metal = [couleurs.or, couleurs.argent, couleurs.bronze][c.rang - 1];
              return (
                <View key={c.userId} style={styles.rangLigne}>
                  <View style={styles.rang}>{metal ? <Medal size={24} color={metal} strokeWidth={2.3} /> : <Texte variante="petitGras">{c.rang}</Texte>}</View>
                  <Personnage nom={c.nom} avatar={c.avatar} points={c.points} badges={c.badges} taille={48} />
                  <View style={{ flex: 1 }}>
                    <Texte variante={cEstMoi ? 'corpsGras' : 'corps'} numberOfLines={1}>
                      {cEstMoi ? 'Vous' : c.nom}
                    </Texte>
                    {c.commune ? (
                      <Texte variante="petit" couleur={couleurs.texteSecondaire}>
                        {c.commune}
                      </Texte>
                    ) : null}
                  </View>
                  <Texte variante="petitGras" couleur={couleurs.primaire}>
                    {c.score} pts
                  </Texte>
                </View>
              );
            })
          ) : (
            <EtatVide icone={Trophy} titre="La place est libre" texte="Le premier signalement utile du mois prend la tête." />
          )}
        </Carte>

        <EnTeteSection titre="Mes signalements" />
        <Carte style={{ padding: 0 }}>
          {mesSignalements.slice(0, 3).map((s) => (
            <View key={s.id}>
              <LigneListe icone={Eye} titre={s.description} sousTitre={ilYa(s.createdAt)} onPress={() => router.push(`/signalement/${s.id}`)} droite={<PastilleNiveau s={STATUTS_SIGNALEMENT[s.statut]} />} />
              <View style={ui.separateur} />
            </View>
          ))}
          <LigneListe icone={Construction} titre="Points noirs" sousTitre="Caniveaux signalés et nettoyages" onPress={() => router.push('/points-noirs')} droite={fleche()} />
          <View style={ui.separateur} />
          <LigneListe icone={Lightbulb} titre="Conseils" sousTitre="Avant, pendant et après la pluie" onPress={() => router.push('/conseils')} droite={fleche()} />
        </Carte>

        <Bouton libelle="Se déconnecter" icone={LogOut} variante="fantome" onPress={deconnecter} />
      </View>
    </ScrollView>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    presentation: { alignItems: 'center', marginTop: espace.s },
    crayon: { position: 'absolute', right: -2, top: 0, width: 40, height: 40, borderRadius: 20, backgroundColor: couleurs.surface, alignItems: 'center', justifyContent: 'center' },
    stats: { flexDirection: 'row', marginTop: espace.m, backgroundColor: couleurs.verre, borderWidth: 1, borderColor: couleurs.verreBord, borderRadius: rayon.l, paddingVertical: espace.sm },
    stat: { flex: 1, alignItems: 'center' },
    feuille: { marginTop: -30, borderTopLeftRadius: 34, borderTopRightRadius: 34, backgroundColor: couleurs.fond, padding: espace.m, gap: espace.sm },
    bloc: { backgroundColor: couleurs.surface, borderRadius: rayon.xl, padding: espace.sm },
    grille: { flexDirection: 'row', flexWrap: 'wrap' },
    badge: { width: '33.33%', alignItems: 'center', paddingVertical: espace.s, borderRadius: rayon.l },
    fois: { position: 'absolute', right: '18%', top: 4, borderRadius: rayon.rond, backgroundColor: couleurs.sos, paddingHorizontal: 7, paddingVertical: 2 },
    detail: { padding: espace.sm, gap: espace.xxs },
    tenue: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, padding: espace.m },
    rangLigne: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, paddingVertical: espace.s },
    rang: { width: 26, alignItems: 'center' },
  }),
);
