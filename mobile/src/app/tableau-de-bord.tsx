import { FileSpreadsheet, FileText } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useCompteur } from '../components/anim';
import { GraphiqueMois } from '../components/GraphiqueMois';
import { Bandeau, Bouton, Carte, Ecran, EnTeteSection, EtatVide, Segments, Squelette, Texte } from '../components/ui';
import { api } from '../lib/api';
import { nombre } from '../lib/format';
import { haptique } from '../lib/haptique';
import { exporterRapport } from '../lib/telecharger';
import type { ResumeRapport } from '../lib/types';
import { couleurs, espace, rayon, selonMode } from '../theme';

type Duree = '30' | '90' | '365';
const JOUR = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Tableau de bord de la mairie : chiffres, évolution, quartiers à traiter en priorité, exports. */
export default function TableauDeBordEcran() {
  const [duree, setDuree] = useState<Duree>('90');
  const [commune, setCommune] = useState<string | null>(null);
  const [r, setR] = useState<ResumeRapport | null>(null);
  const [message, setMessage] = useState<{ type: 'erreur' | 'succes'; texte: string } | null>(null);
  const [exportEnCours, setExport] = useState<'pdf' | 'xlsx' | null>(null);
  const demande = useRef(0);

  const filtre = useCallback(
    () => ({ debut: iso(Date.now() - (Number(duree) - 1) * JOUR), fin: iso(Date.now()), commune: commune ?? undefined }),
    [duree, commune],
  );
  const charger = useCallback(async () => {
    const numero = ++demande.current;
    try {
      const res = await api.rapport(filtre());
      if (numero !== demande.current) return; // un filtre plus récent a été choisi entre-temps
      setR(res);
      setMessage(null);
    } catch (e) {
      if (numero === demande.current) setMessage({ type: 'erreur', texte: (e as Error).message });
    }
  }, [filtre]);
  useEffect(() => {
    void charger();
  }, [charger]);

  async function exporter(format: 'pdf' | 'xlsx') {
    setExport(format);
    setMessage(null);
    try {
      await exporterRapport(format, filtre());
      haptique.succes();
      setMessage({ type: 'succes', texte: 'Rapport prêt. Il ne contient aucun nom de citoyen.' });
    } catch (e) {
      haptique.erreur();
      setMessage({ type: 'erreur', texte: (e as Error).message });
    } finally {
      setExport(null);
    }
  }

  const t = r?.totaux;
  const maxQuartier = Math.max(1, ...(r?.quartiers.map((q) => q.inondations) ?? []));
  return (
    <Ecran enTeteSysteme onRafraichir={charger}>
      <View style={styles.page}>
        <Segments
          options={[
            { cle: '30' as const, libelle: '30 jours' },
            { cle: '90' as const, libelle: '3 mois' },
            { cle: '365' as const, libelle: '1 an' },
          ]}
          valeur={duree}
          onChange={(d) => {
            haptique.selection();
            setDuree(d);
          }}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.communes} accessibilityRole="radiogroup">
          {[null, ...(r?.communes ?? [])].map((c) => {
            const actif = c === commune;
            return (
              <Pressable
                key={c ?? 'toutes'}
                onPress={() => {
                  haptique.selection();
                  setCommune(c);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: actif }}
                style={[styles.puce, actif ? { backgroundColor: couleurs.primaire, borderColor: couleurs.primaire } : null]}
              >
                <Texte variante="petitGras" couleur={actif ? couleurs.surPrimaire : couleurs.texte}>
                  {c ?? 'Toutes les communes'}
                </Texte>
              </Pressable>
            );
          })}
        </ScrollView>
        {message ? <Bandeau type={message.type} texte={message.texte} /> : null}
        {!r && !message ? (
          <>
            <Squelette hauteur={130} />
            <Squelette hauteur={240} />
          </>
        ) : null}

        {t && r ? (
          <>
            <View style={styles.chiffres}>
              <Chiffre n={t.inondations} texte="inondations signalées" sous={`dont ${nombre(t.dangers)} au niveau Danger`} />
              <Chiffre n={t.pointsNoirsOuverts} texte="points noirs à traiter" sous={`${nombre(t.pointsNoirsTraites)} déjà traités`} />
              <Chiffre n={t.plastiqueKg} texte="kg de plastique retirés" sous={`${nombre(t.recetteFcfa)} FCFA de revente`} />
              <Chiffre n={t.alertes} texte="alertes publiées" sous="sur la période" />
            </View>

            <View style={styles.exports}>
              <Bouton libelle="Rapport PDF" icone={FileText} onPress={() => exporter('pdf')} chargement={exportEnCours === 'pdf'} desactive={exportEnCours === 'xlsx'} style={{ flex: 1 }} petit />
              <Bouton
                libelle="Fichier Excel"
                icone={FileSpreadsheet}
                variante="contour"
                onPress={() => exporter('xlsx')}
                chargement={exportEnCours === 'xlsx'}
                desactive={exportEnCours === 'pdf'}
                style={{ flex: 1 }}
                petit
              />
            </View>

            <EnTeteSection titre="Évolution par mois" />
            <Carte>
              <GraphiqueMois donnees={r.evolution} />
            </Carte>

            <EnTeteSection titre="Quartiers les plus touchés" />
            {r.quartiers.length ? (
              <Carte>
                {r.quartiers.slice(0, 5).map((q, i) => (
                  <View key={`${q.commune}-${q.quartier}`} style={{ marginTop: i ? espace.m : 0 }} accessible>
                    <View style={styles.ligne}>
                      <Texte variante="corpsGras" style={{ flex: 1 }}>
                        {q.quartier}
                      </Texte>
                      <Texte variante="corpsGras">{q.inondations}</Texte>
                    </View>
                    <View style={styles.rail}>
                      <View style={[styles.remplissage, { width: `${(q.inondations / maxQuartier) * 100}%` }]} />
                    </View>
                    <Texte variante="petit" couleur={couleurs.texteSecondaire}>
                      {q.commune ?? 'Commune inconnue'}, {q.pointsNoirsOuverts} point{q.pointsNoirsOuverts > 1 ? 's' : ''} noir{q.pointsNoirsOuverts > 1 ? 's' : ''} à traiter
                    </Texte>
                  </View>
                ))}
              </Carte>
            ) : (
              <EtatVide icone={FileText} titre="Aucun signalement sur cette période" />
            )}
          </>
        ) : null}
      </View>
    </Ecran>
  );
}

function Chiffre({ n, texte, sous }: { n: number; texte: string; sous: string }) {
  const v = useCompteur(n);
  return (
    <View style={styles.chiffre} accessible accessibilityLabel={`${nombre(n)} ${texte}, ${sous}`}>
      <Texte variante="affiche">{nombre(v)}</Texte>
      <Texte variante="corpsGras">{texte}</Texte>
      <Texte variante="petit" couleur={couleurs.texteSecondaire}>
        {sous}
      </Texte>
    </View>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    // Sur l'ordinateur de la mairie, la page ne s'étire pas sur tout l'écran
    page: { width: '100%', maxWidth: 960, alignSelf: 'center' },
    communes: { gap: espace.s, paddingVertical: espace.m },
    puce: {
      minHeight: 48,
      justifyContent: 'center',
      paddingHorizontal: espace.m,
      borderRadius: rayon.rond,
      borderWidth: 1.5,
      borderColor: couleurs.bordureForte,
      backgroundColor: couleurs.surface,
    },
    chiffres: { flexDirection: 'row', flexWrap: 'wrap', gap: espace.sm },
    chiffre: {
      flexGrow: 1,
      flexBasis: 150,
      backgroundColor: couleurs.surface,
      borderRadius: rayon.l,
      borderWidth: 1,
      borderColor: couleurs.bordure,
      padding: espace.m,
    },
    exports: { flexDirection: 'row', gap: espace.sm, marginTop: espace.m },
    ligne: { flexDirection: 'row', gap: espace.s },
    rail: { height: 10, borderRadius: rayon.rond, backgroundColor: couleurs.surfaceAlt, overflow: 'hidden', marginVertical: espace.xs },
    remplissage: { height: '100%', borderRadius: rayon.rond, backgroundColor: couleurs.serieEau },
  }),
);
