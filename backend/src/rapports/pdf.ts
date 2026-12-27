import PDFDocument from 'pdfkit';
import { STATUTS_ACTIFS } from '../causes/regles-causes.js';
import { dateFr, moisFr, nombreFr, PRIORITE, RISQUE, STATUT_CAUSE } from './libelles.js';
import type { Rapport } from './rapports.service.js';

const C = {
  marine: '#123A66',
  ciel: '#7CCBF7',
  eau: '#1E88D2',
  vert: '#2E7D32',
  encre: '#14212E',
  gris: '#43566A',
  trait: '#CFE8F8',
  fond: '#F0F9FF',
  blanc: '#FFFFFF',
};
const NIVEAUX = {
  FAIBLE: { plein: '#2E7D32', texte: '#FFFFFF' },
  MODERE: { plein: '#FFB454', texte: '#1A1A1A' },
  ELEVE: { plein: '#C2410C', texte: '#FFFFFF' },
  TRES_ELEVE: { plein: '#C62828', texte: '#FFFFFF' },
} as const;
const M = 48;
const L = 595.28 - 2 * M; // largeur utile A4
const BAS = 841.89 - 60;
type Doc = PDFKit.PDFDocument;

/** Rapport de 3 pages environ pour une réunion : chiffres, carte de risque, points noirs à traiter. */
export function versPdf(r: Rapport): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margin: M,
    bufferPages: true,
    lang: 'fr-FR',
    info: { Title: 'Bilan inondations FlowManage', Author: 'FlowManage' },
  });
  const morceaux: Buffer[] = [];
  const fini = new Promise<Buffer>((ok, ko) => {
    doc.on('data', (c: Buffer) => morceaux.push(c));
    doc.on('end', () => ok(Buffer.concat(morceaux)));
    doc.on('error', ko);
  });

  couverture(doc, r);
  chiffres(doc, r);
  evolution(doc, r);
  quartiers(doc, r);
  doc.addPage();
  carte(doc, r);
  doc.addPage();
  aTraiter(doc, r);

  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // sinon écrire en bas crée une page vide
    doc.font('Helvetica').fontSize(9).fillColor(C.gris);
    doc.text(`FlowManage, généré le ${dateFr(r.periode.genereLe)}`, M, 805, { lineBreak: false });
    doc.text(`${i + 1} / ${count}`, M, 805, { width: L, align: 'right', lineBreak: false });
  }
  doc.end();
  return fini;
}

const titre = (doc: Doc, texte: string, y = doc.y) => {
  doc.font('Helvetica-Bold').fontSize(15).fillColor(C.marine).text(texte, M, y);
  doc.moveDown(0.4);
};

function couverture(doc: Doc, r: Rapport) {
  doc.rect(0, 0, 595.28, 118).fill(C.ciel);
  doc.font('Helvetica-Bold').fontSize(24).fillColor(C.marine).text('Bilan inondations', M, 36);
  doc
    .font('Helvetica')
    .fontSize(12)
    .text(`Du ${dateFr(r.periode.debut)} au ${dateFr(r.periode.fin)}, ${r.periode.commune ?? 'toutes les communes'}`, M, 70);
  doc.y = 142;
}

function chiffres(doc: Doc, r: Rapport) {
  const t = r.totaux;
  const cases = [
    { n: t.inondations, texte: 'inondations signalées', sous: `dont ${nombreFr(t.dangers)} au niveau Danger` },
    {
      n: t.pointsNoirsOuverts,
      texte: 'points noirs à traiter',
      sous: `${nombreFr(t.pointsNoirsTraites)} traités sur ${nombreFr(t.pointsNoirs)}`,
    },
    { n: t.plastiqueKg, texte: 'kg de plastique retirés', sous: `${nombreFr(t.recetteFcfa)} FCFA de revente` },
  ];
  const y = doc.y;
  const l = (L - 24) / 3;
  cases.forEach((c, i) => {
    const x = M + i * (l + 12);
    doc.roundedRect(x, y, l, 86, 8).fill(C.fond);
    doc
      .font('Helvetica-Bold')
      .fontSize(26)
      .fillColor(C.marine)
      .text(nombreFr(c.n), x + 12, y + 12, { width: l - 24 });
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor(C.encre)
      .text(c.texte, x + 12, y + 44, { width: l - 24 });
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(C.gris)
      .text(c.sous, x + 12, y + 62, { width: l - 24 });
  });
  doc.y = y + 110;
}

function evolution(doc: Doc, r: Rapport) {
  titre(doc, 'Évolution par mois');
  const series = [
    { nom: 'Inondations', cle: 'inondations', couleur: C.eau },
    { nom: 'Points noirs', cle: 'pointsNoirs', couleur: C.vert },
  ] as const;
  let lx = M;
  const ly = doc.y;
  for (const s of series) {
    doc.roundedRect(lx, ly + 1, 10, 10, 2).fill(s.couleur);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(C.encre)
      .text(s.nom, lx + 15, ly + 1, { lineBreak: false });
    lx += 95;
  }
  const haut = ly + 34;
  const H = 120;
  const base = haut + H;
  const max = Math.max(1, ...r.evolution.flatMap((e) => [e.inondations, e.pointsNoirs]));
  const pas = L / r.evolution.length;
  const barre = Math.min(24, (pas - 8) / 2);
  const saut = Math.ceil(r.evolution.length / 12); // au plus une douzaine d'étiquettes
  r.evolution.forEach((e, i) => {
    const milieu = M + pas * (i + 0.5);
    series.forEach((s, j) => {
      const v = e[s.cle];
      const h = (v / max) * H;
      const x = milieu + (j === 0 ? -barre - 1 : 1);
      if (h > 0) {
        const a = Math.min(4, h, barre / 2);
        doc
          .path(
            `M${x} ${base} V${base - h + a} Q${x} ${base - h} ${x + a} ${base - h} H${x + barre - a} Q${x + barre} ${base - h} ${x + barre} ${base - h + a} V${base} Z`,
          )
          .fill(s.couleur);
      }
      if (v && barre >= 12)
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(C.encre)
          .text(String(v), x - 10, base - h - 12, { width: barre + 20, align: 'center', lineBreak: false });
    });
    if (i % saut === 0)
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor(C.gris)
        .text(moisFr(e.mois), milieu - 30, base + 6, { width: 60, align: 'center', lineBreak: false });
  });
  doc
    .moveTo(M, base)
    .lineTo(M + L, base)
    .lineWidth(1)
    .stroke(C.gris);
  doc.y = base + 36;
}

interface Colonne {
  titre: string;
  l: number;
  droite?: boolean;
}

/** Tableau simple ; l'en-tête est répété sur chaque nouvelle page. */
function tableau(doc: Doc, cols: Colonne[], lignes: string[][]) {
  const cellule = (textes: string[], y: number) => {
    let x = M;
    textes.forEach((t, i) => {
      doc.text(t, x + 4, y, { width: cols[i].l - 8, align: cols[i].droite ? 'right' : 'left' });
      x += cols[i].l;
    });
  };
  const tete = () => {
    const y = doc.y;
    doc.rect(M, y, L, 22).fill(C.marine);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(C.blanc);
    cellule(
      cols.map((c) => c.titre),
      y + 6,
    );
    doc.y = y + 22;
  };
  tete();
  for (const l of lignes) {
    doc.font('Helvetica').fontSize(10);
    const h = Math.max(...l.map((t, i) => doc.heightOfString(t, { width: cols[i].l - 8 }))) + 10;
    if (doc.y + h > BAS) {
      doc.addPage();
      tete();
      doc.font('Helvetica').fontSize(10);
    }
    const y = doc.y;
    doc.fillColor(C.encre);
    cellule(l, y + 5);
    doc
      .moveTo(M, y + h)
      .lineTo(M + L, y + h)
      .lineWidth(0.5)
      .stroke(C.trait);
    doc.y = y + h;
  }
}

function quartiers(doc: Doc, r: Rapport) {
  titre(doc, 'Quartiers les plus touchés');
  const cinq = r.quartiers.slice(0, 5);
  if (!cinq.length) return vide(doc, 'Aucun signalement sur la période.');
  tableau(
    doc,
    [
      { titre: 'Quartier', l: 200 },
      { titre: 'Commune', l: 95 },
      { titre: 'Inondations', l: 70, droite: true },
      { titre: 'Danger', l: 55, droite: true },
      { titre: 'Points noirs', l: L - 420, droite: true },
    ],
    cinq.map((q) => [q.quartier, q.commune ?? '', String(q.inondations), String(q.dangers), String(q.pointsNoirsOuverts)]),
  );
}

function vide(doc: Doc, texte: string) {
  doc.font('Helvetica').fontSize(11).fillColor(C.gris).text(texte, M);
}

type Anneau = number[][];
function anneaux(geometrie: unknown): Anneau[] {
  const g = geometrie as { type?: string; coordinates?: unknown };
  if (g?.type === 'Polygon') return [(g.coordinates as Anneau[])[0]];
  if (g?.type === 'MultiPolygon') return (g.coordinates as Anneau[][]).map((p) => p[0]);
  return [];
}

/** Plan schématique (sans fond Google, dont l'impression est soumise à licence) : zones numérotées et légende. */
function carte(doc: Doc, r: Rapport) {
  titre(doc, 'Carte de risque', M);
  const zones = r.zones
    .map((z) => ({ ...z, anneaux: anneaux(z.geometrie) }))
    .filter((z) => z.anneaux.length)
    .slice(0, 30);
  const ouverts = r.pointsNoirs.filter((c) => STATUTS_ACTIFS.includes(c.statut));
  if (!zones.length) return vide(doc, 'Aucune zone à risque pour cette sélection.');
  if (zones.some((z) => z.estDemo)) {
    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor('#C2410C')
      .text('Contient des zones de démonstration : ne pas utiliser pour décider de travaux.', M);
    doc.moveDown(0.4);
  }
  const y0 = doc.y;
  const H = 370;
  doc.roundedRect(M, y0, L, H, 8).fill(C.fond);

  // Cadrage sur les zones et les points noirs, à la même échelle en largeur et en hauteur
  const pts = [...zones.flatMap((z) => z.anneaux.flat()), ...ouverts.map((c) => [c.longitude, c.latitude])];
  const [lng, lat] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
  const [gauche, droite, bas, haut] = [Math.min(...lng), Math.max(...lng), Math.min(...lat), Math.max(...lat)];
  const cos = Math.cos((((bas + haut) / 2) * Math.PI) / 180);
  const marge = 30;
  const e = Math.min((L - 2 * marge) / Math.max((droite - gauche) * cos, 0.002), (H - 2 * marge) / Math.max(haut - bas, 0.002));
  const px = (x: number) => M + L / 2 + (x - (gauche + droite) / 2) * cos * e;
  const py = (y: number) => y0 + H / 2 - (y - (bas + haut) / 2) * e;

  doc.save();
  doc.roundedRect(M, y0, L, H, 8).clip();
  for (const z of zones) {
    for (const a of z.anneaux) {
      a.forEach(([x, y], i) => (i ? doc.lineTo(px(x), py(y)) : doc.moveTo(px(x), py(y))));
      doc.closePath().lineWidth(1.2).fillOpacity(0.35).fillAndStroke(NIVEAUX[z.niveau].plein, NIVEAUX[z.niveau].plein);
      doc.fillOpacity(1);
    }
  }
  for (const c of ouverts)
    doc
      .rect(px(c.longitude) - 4, py(c.latitude) - 4, 8, 8)
      .lineWidth(1.5)
      .fillAndStroke(C.marine, C.blanc);
  zones.forEach((z, i) => {
    const a = z.anneaux[0];
    const [cx, cy] = [px(a.reduce((s, p) => s + p[0], 0) / a.length), py(a.reduce((s, p) => s + p[1], 0) / a.length)];
    doc.circle(cx, cy, 7.5).lineWidth(1.5).fillAndStroke(NIVEAUX[z.niveau].plein, C.blanc);
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(NIVEAUX[z.niveau].texte)
      .text(String(i + 1), cx - 9, cy - 3.5, { width: 18, align: 'center', lineBreak: false });
  });
  doc.restore();

  doc.y = y0 + H + 12;
  const yl = doc.y;
  doc.rect(M, yl, 9, 9).fill(C.marine);
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(C.encre)
    .text(`Point noir à traiter (${ouverts.length}). Les numéros renvoient au tableau.`, M + 15, yl);
  doc.y = yl + 22;
  tableau(
    doc,
    [
      { titre: 'N°', l: 32 },
      { titre: 'Zone', l: 225 },
      { titre: 'Commune', l: 100 },
      { titre: 'Risque', l: 80 },
      { titre: 'Indice', l: L - 437, droite: true },
    ],
    zones.map((z, i) => [String(i + 1), z.nom, z.commune, RISQUE[z.niveau], `${Math.round(z.score)}/100`]),
  );
}

function aTraiter(doc: Doc, r: Rapport) {
  titre(doc, 'Points noirs à traiter', M);
  const liste = r.pointsNoirs.filter((c) => STATUTS_ACTIFS.includes(c.statut));
  if (!liste.length) return vide(doc, 'Tous les points noirs vérifiés sont traités.');
  const max = 60;
  tableau(
    doc,
    [
      { titre: 'Priorité', l: 58 },
      { titre: 'Problème', l: 125 },
      { titre: 'Lieu', l: 130 },
      { titre: 'Statut', l: 62 },
      { titre: 'Confié à', l: L - 375 },
    ],
    liste
      .slice(0, max)
      .map((c) => [
        PRIORITE[c.priorite],
        c.libelle,
        [c.quartier, c.commune].filter(Boolean).join(', '),
        STATUT_CAUSE[c.statut],
        c.organisation ?? 'Personne',
      ]),
  );
  if (liste.length > max) {
    doc.moveDown(0.6);
    vide(doc, `Et ${liste.length - max} autres : la liste complète est dans l'export Excel.`);
  }
}
