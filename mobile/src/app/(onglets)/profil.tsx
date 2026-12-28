import { useFocusEffect, useRouter } from 'expo-router';
import {
  Award,
  ChevronRight,
  Pencil,
  Construction,
  Eye,
  HandHeart,
  HardHat,
  LifeBuoy,
  LogOut,
  Medal,
  Megaphone,
  Recycle,
  ShieldCheck,
  Trophy,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Apparition, BarreProgression } from '../../components/anim';
import { Vagues } from '../../components/Eau';
import { Personnage } from '../../components/Personnage';
import {
  Bouton,
  Carte,
  Ecran,
  EnTeteSection,
  EtatVide,
  LigneListe,
  PastilleNiveau,
  styles as ui,
  Texte,
  TexteContour,
} from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ilYa, NIVEAUX_INONDATION, rang, STATUTS_SIGNALEMENT } from '../../lib/format';
import { grade, GRADES } from '../../lib/personnage';
import type { Classement, Signalement } from '../../lib/types';
import { couleurs, espace, ombre, rayon, selonMode } from '../../theme';

const BADGES: Record<string, { icone: LucideIcon; couleur: string; fond: string }> = selonMode(() => ({
  SENTINELLE: { icone: Eye, couleur: couleurs.primaire, fond: couleurs.primaireDoux },
  VIGIE_QUARTIER: { icone: ShieldCheck, couleur: couleurs.succes, fond: couleurs.succesDoux },
  SOLIDAIRE: { icone: HandHeart, couleur: couleurs.risque, fond: couleurs.risqueDoux },
  GARDIEN_CANIVEAUX: { icone: Recycle, couleur: couleurs.secondaire, fond: couleurs.secondaireDoux },
  MEILLEUR_CITOYEN: { icone: Trophy, couleur: couleurs.or, fond: couleurs.orDoux },
}));

const ROLES: Record<string, string> = {
  CITOYEN: 'Citoyen',
  SECOURISTE: 'Secouriste',
  AUTORITE: 'Autorité',
  ADMIN: 'Administrateur',
  PARTENAIRE: 'Partenaire',
};

export default function ProfilEcran() {
  const router = useRouter();
  const { utilisateur, rafraichir, deconnecter } = useAuth();
  const [classement, setClassement] = useState<Classement | null>(null);
  const [mesSignalements, setMesSignalements] = useState<Signalement[]>([]);
  const [chargement, setChargement] = useState(false);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const [, c, s] = await Promise.all([rafraichir(), api.classement(), api.mesSignalements()]);
      setClassement(c);
      setMesSignalements(s);
    } catch {
      /* hors ligne : on garde l'affichage précédent */
    } finally {
      setChargement(false);
    }
  }, [rafraichir]);

  useFocusEffect(
    useCallback(() => {
      void charger();
    }, [charger]),
  );

  if (!utilisateur) return null;
  const moi = classement?.classement.find((c) => c.userId === utilisateur.id);
  const monRang = moi?.rang;
  const role = utilisateur.role;
  const g = grade(utilisateur.points);
  const suivant = GRADES[g + 1];

  // Prochain objectif (gamification « Meilleur citoyen »)
  const codes = new Set(utilisateur.badges?.map((b) => b.badge.code));
  const confirmes = mesSignalements.filter((s) => s.statut === 'CONFIRME' || s.statut === 'RESOLU').length;
  const premier = classement?.classement[0];
  const objectif = !codes.has('SENTINELLE')
    ? { badge: 'SENTINELLE', titre: 'Sentinelle', detail: 'Envoyez votre premier signalement', valeur: mesSignalements.length, cible: 1 }
    : !codes.has('VIGIE_QUARTIER')
      ? {
          badge: 'VIGIE_QUARTIER',
          titre: 'Vigie du quartier',
          detail: `${confirmes}/5 signalements confirmés par les autorités`,
          valeur: confirmes,
          cible: 5,
        }
      : {
          badge: 'MEILLEUR_CITOYEN',
          titre: 'Meilleur citoyen du mois',
          detail:
            monRang === 1
              ? 'Vous êtes en tête ce mois-ci, continuez !'
              : `${Math.max(0, (premier?.score ?? 0) - (moi?.score ?? 0))} points d'écart avec le 1er`,
          valeur: moi?.score ?? 0,
          cible: Math.max(1, premier?.score ?? 1),
        };
  const styleObjectif = BADGES[objectif.badge];

  return (
    <Ecran titre="Mon profil" onRafraichir={charger} rafraichissement={chargement}>
      {/* Carte d'identité + statistiques */}
      <View style={[styles.identite, ombre.moyenne]}>
        <View style={styles.vague} pointerEvents="none">
          <Vagues hauteur={70} couleur={couleurs.herosVague} opacite={0.7} />
        </View>
        <View style={styles.presentation}>
          <Pressable onPress={() => router.push('/personnage')} accessibilityRole="button" accessibilityLabel="Changer mon personnage">
            <Personnage nom={utilisateur.nom} avatar={utilisateur.avatar} points={utilisateur.points} taille={132} />
            <View style={styles.crayon}>
              <Pencil size={18} color={couleurs.surPrimaire} strokeWidth={2.6} />
            </View>
          </Pressable>
          <TexteContour variante="titre1" centre>
            {utilisateur.nom}
          </TexteContour>
          <View style={styles.grade}>
            <Texte variante="titre3" couleur={couleurs.primaireFonce}>
              {GRADES[g].nom}
            </Texte>
          </View>
          <Texte variante="petit" couleur={couleurs.surHeros}>
            {[utilisateur.organisation?.nom ?? ROLES[role], utilisateur.commune].filter(Boolean).join(' · ')}
          </Texte>
        </View>
        <View style={styles.stats}>
          {[
            { valeur: String(utilisateur.points), libelle: 'points' },
            { valeur: monRang ? rang(monRang) : '—', libelle: 'ce mois-ci' },
            { valeur: String(mesSignalements.length), libelle: 'signalements' },
          ].map((s) => (
            <View key={s.libelle} style={styles.stat}>
              <Texte variante="titre1" couleur={couleurs.surHeros}>
                {s.valeur}
              </Texte>
              <Texte variante="petit" couleur={couleurs.surHeros}>
                {s.libelle}
              </Texte>
            </View>
          ))}
        </View>
      </View>

      {suivant ? (
        <Carte style={{ marginTop: espace.m }}>
          <View style={ui.ligne}>
            <Personnage nom={utilisateur.nom} avatar={utilisateur.avatar} grade={g + 1} taille={64} />
            <View style={{ flex: 1, gap: espace.xs }}>
              <Texte variante="titre3">{suivant.nom}</Texte>
              <BarreProgression valeur={(utilisateur.points - GRADES[g].points) / (suivant.points - GRADES[g].points)} couleur={couleurs.eauProfonde} hauteur={14} />
              <Texte variante="petit" couleur={couleurs.texteSecondaire}>
                Encore {suivant.points - utilisateur.points} points : {suivant.tenue.toLowerCase()}
              </Texte>
            </View>
          </View>
        </Carte>
      ) : null}

      <Apparition index={1}>
        <Carte style={suivant ? undefined : { marginTop: espace.m }}>
          <View style={ui.ligne}>
            <View style={[styles.iconeObjectif, { backgroundColor: styleObjectif.fond }]}>
              <styleObjectif.icone size={22} color={styleObjectif.couleur} />
            </View>
            <View style={{ flex: 1 }}>
              <Texte variante="legende" couleur={couleurs.texteSecondaire}>
                PROCHAIN OBJECTIF
              </Texte>
              <Texte variante="corpsGras">{objectif.titre}</Texte>
            </View>
          </View>
          <View style={{ marginTop: espace.sm }}>
            <BarreProgression valeur={objectif.valeur / objectif.cible} couleur={styleObjectif.couleur} fond={styleObjectif.fond} />
          </View>
          <Texte variante="petit" couleur={couleurs.texteSecondaire} style={{ marginTop: espace.xs }}>
            {objectif.detail}
          </Texte>
        </Carte>
      </Apparition>

      <Carte style={{ padding: 0 }}>
        <LigneListe
          icone={Construction}
          titre="Points noirs"
          sousTitre="Suivre mes signalements et les nettoyages"
          couleurIcone={couleurs.secondaire}
          fondIcone={couleurs.secondaireDoux}
          onPress={() => router.push('/points-noirs')}
          droite={<ChevronRight size={20} color={couleurs.texteSecondaire} />}
        />
      </Carte>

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
                droite={<ChevronRight size={20} color={couleurs.texteSecondaire} />}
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
                  droite={<ChevronRight size={20} color={couleurs.texteSecondaire} />}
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
                droite={<ChevronRight size={20} color={couleurs.texteSecondaire} />}
              />
            ) : null}
          </Carte>
        </>
      ) : null}

      <EnTeteSection titre="Mes badges" />
      {utilisateur.badges?.length ? (
        <View style={styles.grille}>
          {utilisateur.badges.map((b, i) => {
            const st = BADGES[b.badge.code] ?? { icone: Award, couleur: couleurs.primaire, fond: couleurs.primaireDoux };
            return (
              <Apparition key={b.id} index={i} style={styles.badgeCase}>
                <View style={styles.badge} accessible accessibilityLabel={`Badge ${b.badge.nom}`}>
                  <View style={[styles.iconeBadge, { backgroundColor: st.fond }]}>
                    <st.icone size={26} color={st.couleur} strokeWidth={2.2} />
                  </View>
                  <Texte variante="petitGras" style={{ textAlign: 'center' }}>
                    {b.badge.nom}
                  </Texte>
                  <Texte variante="legende" couleur={couleurs.texteSecondaire} style={{ textAlign: 'center' }}>
                    {b.periode || b.badge.description}
                  </Texte>
                </View>
              </Apparition>
            );
          })}
        </View>
      ) : (
        <Carte>
          <EtatVide icone={Award} titre="Pas encore de badge" texte="Envoyez votre premier signalement pour devenir Sentinelle." />
        </Carte>
      )}

      <EnTeteSection titre="Meilleur citoyen du mois" />
      <Carte style={{ padding: 0 }}>
        {classement?.classement.length ? (
          classement.classement.slice(0, 10).map((c, i) => {
            const moi = c.userId === utilisateur.id;
            const podium = [couleurs.or, couleurs.argent, couleurs.bronze][c.rang - 1];
            return (
              <View key={c.userId}>
                {i > 0 ? <View style={[ui.separateur, { marginLeft: espace.m }]} /> : null}
                <View style={[styles.rangLigne, moi ? { backgroundColor: couleurs.primaireTresDoux } : null]}>
                  <View style={styles.rang}>
                    {podium ? (
                      <Medal size={22} color={podium} />
                    ) : (
                      <Texte variante="petitGras" couleur={couleurs.texteSecondaire}>
                        {c.rang}
                      </Texte>
                    )}
                  </View>
                  <Personnage nom={c.nom} avatar={c.avatar} points={c.points} taille={44} />
                  <View style={{ flex: 1 }}>
                    <Texte variante={moi ? 'corpsGras' : 'corps'} numberOfLines={1}>
                      {c.nom}
                      {moi ? ' (vous)' : ''}
                    </Texte>
                    {c.commune ? (
                      <Texte variante="petit" couleur={couleurs.texteSecondaire}>
                        {c.commune}
                      </Texte>
                    ) : null}
                  </View>
                  <Texte variante="corpsGras" couleur={couleurs.primaire}>
                    {c.score} pts
                  </Texte>
                </View>
              </View>
            );
          })
        ) : (
          <EtatVide icone={Trophy} titre="Classement vide" texte="Soyez le premier à signaler ce mois-ci." />
        )}
      </Carte>

      <EnTeteSection titre="Mes signalements" />
      {mesSignalements.length ? (
        mesSignalements.slice(0, 10).map((s) => (
          <Carte key={s.id} onPress={() => router.push(`/signalement/${s.id}`)} accent={NIVEAUX_INONDATION[s.niveau].couleur}>
            <View style={ui.entre}>
              <PastilleNiveau s={STATUTS_SIGNALEMENT[s.statut]} />
              <Texte variante="petit" couleur={couleurs.texteSecondaire}>
                {ilYa(s.createdAt)}
              </Texte>
            </View>
            <Texte variante="corps" style={{ marginTop: espace.s }} numberOfLines={2}>
              {s.description}
            </Texte>
          </Carte>
        ))
      ) : (
        <Carte>
          <EtatVide icone={Eye} titre="Aucun signalement" texte="Vos signalements apparaîtront ici." />
        </Carte>
      )}

      <Bouton libelle="Se déconnecter" icone={LogOut} variante="fantome" onPress={deconnecter} style={{ marginTop: espace.l }} />
    </Ecran>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    identite: { backgroundColor: couleurs.heros, borderRadius: rayon.xl, padding: espace.m, overflow: 'hidden' },
    presentation: { alignItems: 'center', gap: espace.xs },
    crayon: { position: 'absolute', right: 0, bottom: 2, width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: couleurs.heros, backgroundColor: couleurs.primaire, alignItems: 'center', justifyContent: 'center' },
    grade: { backgroundColor: couleurs.surface, borderRadius: rayon.rond, paddingHorizontal: espace.m, paddingVertical: espace.xs },
    vague: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 60 },
    stats: {
      flexDirection: 'row',
      marginTop: espace.m,
      backgroundColor: couleurs.herosVoile,
      borderRadius: rayon.l,
      paddingVertical: espace.sm,
    },
    stat: { flex: 1, alignItems: 'center' },
    grille: { flexDirection: 'row', flexWrap: 'wrap', gap: espace.sm },
    badgeCase: { width: '48%', flexGrow: 1 },
    iconeObjectif: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    badge: {
      flex: 1,
      backgroundColor: couleurs.surface,
      borderRadius: rayon.l,
      borderWidth: 1,
      borderColor: couleurs.bordure,
      padding: espace.m,
      alignItems: 'center',
      gap: espace.xs,
    },
    iconeBadge: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: espace.xs },
    rangLigne: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, paddingHorizontal: espace.m, paddingVertical: espace.sm },
    rang: { width: 28, alignItems: 'center' },
  }),
);
