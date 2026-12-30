/**
 * Données de démonstration : npm run seed
 * Comptes créés (mot de passe : FlowManage2026!) :
 *   admin@flowmanage.ci, recyclage@flowmanage.ci, voirie@flowmanage.ci
 *   autorite@flowmanage.ci, secours@flowmanage.ci, citoyen1@flowmanage.ci … citoyen3@flowmanage.ci
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { adaptateur } from '../src/prisma/connexion.js';
import type { MomentConseil, NiveauRisque, Role, TypeOrganisation } from '../src/generated/prisma/enums.js';

const prisma = new PrismaClient({ adapter: adaptateur(process.env.DATABASE_URL!) });

/** Carré d'environ `demiCoteM` mètres autour d'un point (GeoJSON Polygon). */
function carre(lat: number, lng: number, demiCoteM: number) {
  const dLat = demiCoteM / 111_320;
  const dLng = demiCoteM / (111_320 * Math.cos((lat * Math.PI) / 180));
  return {
    type: 'Polygon',
    coordinates: [
      [
        [lng - dLng, lat - dLat],
        [lng + dLng, lat - dLat],
        [lng + dLng, lat + dLat],
        [lng - dLng, lat + dLat],
        [lng - dLng, lat - dLat],
      ],
    ],
  };
}

// ⚠️ Zones de DÉMONSTRATION : emplacements et niveaux indicatifs, à remplacer
// par les données du service cartographie (branche cartographie-donnees).
const ZONES: { code: string; nom: string; commune: string; lat: number; lng: number; niveau: NiveauRisque; score: number }[] = [
  { code: 'ABJ-COCODY-PALMERAIE', nom: 'Riviera Palmeraie (bas-fonds)', commune: 'Cocody', lat: 5.3705, lng: -3.9625, niveau: 'ELEVE', score: 70 },
  { code: 'ABJ-ATTECOUBE-MOSSIKRO', nom: 'Mossikro', commune: 'Attécoubé', lat: 5.3485, lng: -4.0405, niveau: 'TRES_ELEVE', score: 85 },
  { code: 'ABJ-YOPOUGON-NIANGON', nom: 'Niangon (bas-fonds)', commune: 'Yopougon', lat: 5.3295, lng: -4.0875, niveau: 'MODERE', score: 50 },
  { code: 'ABJ-ABOBO-GARE', nom: 'Abobo Gare', commune: 'Abobo', lat: 5.4175, lng: -4.0195, niveau: 'MODERE', score: 45 },
  { code: 'ABJ-PLATEAU-CENTRE', nom: 'Plateau centre', commune: 'Plateau', lat: 5.3235, lng: -4.0205, niveau: 'FAIBLE', score: 15 },
];

const CONSEILS: { moment: MomentConseil; titre: string; contenu: string }[] = [
  { moment: 'AVANT', titre: 'Préparer un kit d’urgence', contenu: 'Eau potable, lampe torche, piles, médicaments, copies des papiers importants dans un sac étanche.' },
  { moment: 'AVANT', titre: 'Dégager les caniveaux', contenu: 'Ne jetez pas d’ordures dans les caniveaux : bouchés, ils provoquent la montée des eaux dans le quartier.' },
  { moment: 'AVANT', titre: 'Surveiller la météo', contenu: 'Suivez les bulletins de la SODEXAM et les alertes FlowManage pendant la saison des pluies.' },
  { moment: 'AVANT', titre: 'Repérer un lieu en hauteur', contenu: 'Identifiez à l’avance un endroit sûr et surélevé où vous réfugier avec votre famille.' },
  { moment: 'PENDANT', titre: 'Se mettre en hauteur', contenu: 'Montez à l’étage ou rejoignez un lieu élevé. Ne restez pas dans un sous-sol ou un bas-fond.' },
  { moment: 'PENDANT', titre: 'Couper l’électricité', contenu: 'Coupez le courant au disjoncteur si vous pouvez le faire sans toucher l’eau.' },
  { moment: 'PENDANT', titre: 'Ne pas traverser l’eau', contenu: '30 cm d’eau suffisent à emporter une voiture, 15 cm à faire tomber un adulte. Ne traversez pas à pied ni en véhicule.' },
  { moment: 'PENDANT', titre: 'Appeler les secours', contenu: 'Sapeurs-pompiers : 180 — SAMU : 185 — Police : 110 / 111 / 170. Utilisez aussi le bouton SOS de FlowManage.' },
  { moment: 'APRES', titre: 'Attendre l’autorisation', contenu: 'Ne rentrez chez vous que lorsque les autorités l’autorisent. Méfiez-vous des murs et sols fragilisés.' },
  { moment: 'APRES', titre: 'Eau et hygiène', contenu: 'Ne buvez pas l’eau du robinet avant confirmation. Lavez-vous les mains : l’eau de crue est souvent contaminée.' },
  { moment: 'APRES', titre: 'Signaler les dégâts', contenu: 'Photographiez les dégâts et signalez les zones encore inondées dans FlowManage pour aider les autres.' },
];

const BADGES = [
  { code: 'SENTINELLE', nom: 'Sentinelle', description: 'Premier signalement envoyé', icone: 'eye' },
  { code: 'VOISIN_ATTENTIF', nom: 'Voisin attentif', description: 'Première confirmation donnée à un voisin', icone: 'hand' },
  { code: 'OEIL_FIABLE', nom: 'Œil fiable', description: 'Premier signalement confirmé par les autorités', icone: 'check' },
  { code: 'EAU_LIBRE', nom: 'Eau libre', description: 'Un caniveau nettoyé grâce à vous', icone: 'waves' },
  { code: 'PILIER', nom: 'Pilier du quartier', description: '15 signalements confirmés par les autorités', icone: 'star' },
  { code: 'VIGIE_QUARTIER', nom: 'Vigie du quartier', description: '5 signalements confirmés par les autorités', icone: 'shield' },
  { code: 'SOLIDAIRE', nom: 'Solidaire', description: '10 signalements d’autres habitants confirmés', icone: 'people' },
  { code: 'GARDIEN_CANIVEAUX', nom: 'Gardien des caniveaux', description: '3 points noirs validés', icone: 'recycle' },
  { code: 'MEILLEUR_CITOYEN', nom: 'Meilleur citoyen du mois', description: 'Premier du classement mensuel', icone: 'trophy' },
];

// ⚠️ Organisations de DÉMONSTRATION (fictives) : à remplacer par les vrais partenaires une fois les accords signés.
const ORGANISATIONS: { nom: string; type: TypeOrganisation; commune?: string }[] = [
  { nom: 'Mairie de Cocody (démo)', type: 'MAIRIE', commune: 'Cocody' },
  { nom: 'Recyclage Lagune (démo)', type: 'ENTREPRISE_RECYCLAGE' },
  { nom: 'Voirie et assainissement (démo)', type: 'SERVICE_TECHNIQUE' },
];

/**
 * Le mot de passe de démonstration est écrit dans le README, donc connu de tous.
 * En ligne, il faut en choisir un autre : sinon n'importe qui serait administrateur.
 */
const MOT_DE_PASSE_PUBLIC = 'FlowManage2026!';
function motDePasseDemo() {
  const choisi = process.env.MOT_DE_PASSE_DEMO;
  if (process.env.NODE_ENV === 'production' && (!choisi || choisi === MOT_DE_PASSE_PUBLIC || choisi.length < 12)) {
    throw new Error('MOT_DE_PASSE_DEMO : en production, choisir un mot de passe de 12 caractères ou plus, différent de celui du README');
  }
  return choisi ?? MOT_DE_PASSE_PUBLIC;
}

async function main() {
  const motDePasse = await bcrypt.hash(motDePasseDemo(), 10);
  const organisations: Record<string, string> = {};
  for (const o of ORGANISATIONS) {
    const { id } = await prisma.organisation.upsert({ where: { nom: o.nom }, create: { ...o, estDemo: true }, update: {} });
    organisations[o.type] = id;
  }

  const comptes: { email: string; nom: string; role: Role; commune: string; organisationId?: string }[] = [
    { email: 'admin@flowmanage.ci', nom: 'Admin FlowManage', role: 'ADMIN', commune: 'Plateau' },
    { email: 'autorite@flowmanage.ci', nom: 'Agent Mairie Cocody', role: 'AUTORITE', commune: 'Cocody', organisationId: organisations.MAIRIE },
    { email: 'recyclage@flowmanage.ci', nom: 'Équipe Recyclage Lagune', role: 'PARTENAIRE', commune: 'Cocody', organisationId: organisations.ENTREPRISE_RECYCLAGE },
    { email: 'voirie@flowmanage.ci', nom: 'Équipe Voirie', role: 'PARTENAIRE', commune: 'Cocody', organisationId: organisations.SERVICE_TECHNIQUE },
    { email: 'secours@flowmanage.ci', nom: 'Équipe GSPM', role: 'SECOURISTE', commune: 'Cocody' },
    { email: 'citoyen1@flowmanage.ci', nom: 'Awa Koné', role: 'CITOYEN', commune: 'Cocody' },
    { email: 'citoyen2@flowmanage.ci', nom: 'Yao Kouassi', role: 'CITOYEN', commune: 'Cocody' },
    { email: 'citoyen3@flowmanage.ci', nom: 'Fatou Traoré', role: 'CITOYEN', commune: 'Yopougon' },
  ];
  for (const c of comptes) {
    await prisma.user.upsert({ where: { email: c.email }, create: { ...c, motDePasse }, update: { role: c.role, organisationId: c.organisationId ?? null } });
  }

  for (const z of ZONES) {
    const data = {
      code: z.code,
      nom: z.nom,
      commune: z.commune,
      niveau: z.niveau,
      score: z.score,
      geometrie: carre(z.lat, z.lng, 450),
      source: 'démonstration',
      estDemo: true,
    };
    // update vide : ne pas écraser les contours précis envoyés par le service cartographie
    await prisma.zoneRisque.upsert({ where: { code: z.code }, create: data, update: {} });
  }

  if ((await prisma.conseil.count()) === 0) {
    await prisma.conseil.createMany({ data: CONSEILS.map((c, i) => ({ ...c, ordre: i })) });
  }

  for (const b of BADGES) {
    await prisma.badge.upsert({ where: { code: b.code }, create: b, update: b });
  }

  console.log(`✔ ${comptes.length} comptes, ${ORGANISATIONS.length} organisations, ${ZONES.length} zones, ${CONSEILS.length} conseils, ${BADGES.length} badges`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
