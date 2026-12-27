import ecrireExcel, { type Row, type Sheet } from 'write-excel-file/node';
import { dateFr, moisFr, NIVEAU_EAU, PRIORITE, RISQUE, STATUT_CAUSE, STATUT_EAU } from './libelles.js';
import type { Rapport } from './rapports.service.js';

const entete = (...titres: string[]): Row =>
  titres.map((value) => ({
    value,
    fontWeight: 'bold',
    textColor: '#FFFFFF',
    backgroundColor: '#0F2A43',
    wrap: true,
    alignVertical: 'center',
  }));
const date = (d: Date | null) => (d ? { value: d, type: Date, format: 'dd/mm/yyyy' } : null);
const nb = (value: number, format = '#,##0') => ({ value, type: Number, format });
const largeurs = (...l: number[]) => l.map((width) => ({ width }));

/** Classeur Excel : une feuille par question, dates et nombres exploitables (filtres, tableaux croisés). */
export function versExcel(r: Rapport): Promise<Buffer> {
  const t = r.totaux;
  const feuilles: Sheet<never>[] = [
    {
      sheet: 'Synthèse',
      columns: largeurs(42, 18),
      data: [
        [{ value: 'FlowManage : bilan inondations', fontWeight: 'bold', fontSize: 16, textColor: '#0F2A43' }],
        [`Du ${dateFr(r.periode.debut)} au ${dateFr(r.periode.fin)}, ${r.periode.commune ?? 'toutes les communes'}`],
        [`Généré le ${dateFr(r.periode.genereLe)}`],
        [],
        entete('Indicateur', 'Valeur'),
        ['Inondations signalées', nb(t.inondations)],
        ['dont niveau Danger', nb(t.dangers)],
        ['Alertes publiées', nb(t.alertes)],
        ['Points noirs vérifiés', nb(t.pointsNoirs)],
        ['dont traités', nb(t.pointsNoirsTraites)],
        ['dont encore ouverts', nb(t.pointsNoirsOuverts)],
        ['Plastique collecté (kg)', nb(t.plastiqueKg, '#,##0.0')],
        ['Revente du plastique (FCFA)', nb(t.recetteFcfa)],
      ],
    },
    {
      sheet: 'Évolution',
      columns: largeurs(16, 16, 16),
      stickyRowsCount: 1,
      data: [
        entete('Mois', 'Inondations', 'Points noirs'),
        ...r.evolution.map((e) => [moisFr(e.mois), nb(e.inondations), nb(e.pointsNoirs)]),
      ],
    },
    {
      sheet: 'Quartiers',
      columns: largeurs(38, 18, 14, 16, 20),
      stickyRowsCount: 1,
      data: [
        entete('Quartier', 'Commune', 'Inondations', 'Niveau Danger', 'Points noirs ouverts'),
        ...r.quartiers.map((q) => [q.quartier, q.commune, nb(q.inondations), nb(q.dangers), nb(q.pointsNoirsOuverts)]),
      ],
    },
    {
      sheet: 'Zones à risque',
      columns: largeurs(38, 18, 14, 14, 22),
      stickyRowsCount: 1,
      data: [
        entete('Zone', 'Commune', 'Risque', 'Indice / 100', 'Source'),
        ...r.zones.map((z) => [z.nom, z.commune, RISQUE[z.niveau], nb(z.score), z.estDemo ? 'Démonstration' : 'Données réelles']),
      ],
    },
    {
      sheet: 'Inondations',
      columns: largeurs(12, 18, 38, 18, 16, 15, 12, 12),
      stickyRowsCount: 1,
      data: [
        entete('Date', 'Commune', 'Zone', 'Niveau', 'Statut', 'Confirmations', 'Latitude', 'Longitude'),
        ...r.inondations.map((s) => [
          date(s.createdAt),
          s.commune,
          s.quartier,
          NIVEAU_EAU[s.niveau],
          STATUT_EAU[s.statut],
          nb(s.confirmations),
          nb(s.latitude, '0.00000'),
          nb(s.longitude, '0.00000'),
        ]),
      ],
    },
    {
      sheet: 'Points noirs',
      columns: largeurs(12, 28, 18, 28, 12, 16, 32, 12, 14, 16, 12, 12),
      stickyRowsCount: 1,
      data: [
        entete(
          'Date',
          'Type',
          'Commune',
          'Quartier',
          'Priorité',
          'Statut',
          'Organisation',
          'Clôturé le',
          'Plastique (kg)',
          'Revente (FCFA)',
          'Latitude',
          'Longitude',
        ),
        ...r.pointsNoirs.map((c) => [
          date(c.createdAt),
          c.libelle,
          c.commune,
          c.quartier,
          PRIORITE[c.priorite],
          STATUT_CAUSE[c.statut],
          c.organisation,
          date(c.clotureeLe),
          nb(c.plastiqueKg, '#,##0.0'),
          nb(c.recetteFcfa),
          nb(c.latitude, '0.00000'),
          nb(c.longitude, '0.00000'),
        ]),
      ],
    },
  ];
  return ecrireExcel(feuilles).toBuffer();
}
