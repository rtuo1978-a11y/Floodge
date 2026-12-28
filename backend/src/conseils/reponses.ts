/**
 * Réponses de l'assistant sans modèle d'IA : fiables, immédiates, et valables hors service IA.
 * Les cas de danger passent toujours par ici, même quand une IA est branchée.
 */
const normaliser = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Mots entiers, accords tolérés. */
const contient = (texte: string, mots: string[]) => mots.some((m) => new RegExp(`\\b${m}(e|s|es|x|r|nt)?\\b`).test(texte));

const DANGER = {
  mots: [
    'bloque', 'coince', 'piege', 'emporte', 'noye', 'noie', 'blesse', 'au secours', 'aidez moi', 'sur le toit', 'disparu', 'eboulement',
    'effondre', 'poitrine', 'jusqu au cou', 'courant fort', 'electrocute', 'en danger', 'mourir', 'inconscient',
  ],
  reponse:
    'Appelez tout de suite les sapeurs-pompiers au 180, ou glissez le bouton Urgence de FlowManage. ' +
    "En attendant : montez le plus haut possible, ne touchez ni l'eau ni les appareils électriques, gardez votre téléphone allumé et faites-vous voir (lampe, tissu de couleur).",
};

const SUJETS: { mots: string[]; reponse: string }[] = [
  {
    mots: ['voiture', 'conduire', 'conduis', 'rouler', 'moto', 'gbaka', 'taxi', 'traverser', 'traverse', 'route'],
    reponse:
      "Ne traversez pas une rue inondée. 15 cm d'eau peuvent faire tomber un adulte et 30 cm emporter une voiture. Faites demi-tour. " +
      'Dans FlowManage, faites un appui long sur la carte : le trajet proposé évite les rues inondées.',
  },
  {
    mots: ['electricite', 'courant', 'disjoncteur', 'prise', 'compteur', 'cable', 'electrique'],
    reponse:
      "Coupez le courant au disjoncteur, seulement si vous pouvez y aller sans marcher dans l'eau. Sinon, éloignez-vous et appelez le 180. " +
      "Ne rallumez rien avant qu'un électricien ait tout vérifié.",
  },
  {
    mots: ['sac', 'kit', 'preparer', 'prepare', 'preparation', 'avant la pluie', 'saison des pluies', 'papier', 'document'],
    reponse:
      "Préparez un sac que vous pouvez attraper vite : eau potable, lampe et piles, médicaments, chargeur, un peu d'argent, vêtements secs et copies des papiers dans une pochette étanche. " +
      'Repérez aussi un endroit en hauteur où aller avec votre famille.',
  },
  {
    mots: ['caniveau', 'ordure', 'poubelle', 'dechet', 'plastique', 'point noir', 'points noirs', 'egout', 'bouche'],
    reponse:
      "Un caniveau bouché fait monter l'eau dans tout le quartier. Dans FlowManage : Signaler, puis « Un point noir », puis une photo. " +
      "L'équipe vérifie et transmet à la mairie ou à un partenaire. Vous suivez le nettoyage dans votre profil.",
  },
  {
    mots: ['boire', 'robinet', 'potable', 'eau propre', 'maladie', 'diarrhee', 'cholera', 'hygiene', 'moustique', 'paludisme', 'laver'],
    reponse:
      "Ne buvez pas l'eau du robinet avant qu'on confirme qu'elle est propre : prenez de l'eau en bouteille, ou faites-la bouillir. Lavez-vous les mains au savon, jetez les aliments mouillés et videz l'eau stagnante. " +
      'Fièvre ou diarrhée : allez vite au centre de santé.',
  },
  {
    mots: ['rentrer', 'retourner', 'retour', 'apres l inondation', 'nettoyer', 'nettoyage', 'degat', 'mur', 'fissure', 'assurance'],
    reponse:
      "Attendez l'accord des autorités avant de rentrer. Entrez de jour, regardez si les murs ou le sol sont fissurés, et laissez le courant coupé. " +
      'Photographiez les dégâts avant de nettoyer, avec des gants et des bottes.',
  },
  {
    mots: ['enfant', 'bebe', 'ecole', 'personne agee', 'grand mere', 'grand pere', 'enceinte', 'handicap', 'handicape'],
    reponse:
      "Mettez d'abord les enfants, les personnes âgées et les femmes enceintes en hauteur, avant que l'eau n'arrive. Tenez les enfants par la main et ne les laissez jamais jouer dans l'eau ni près d'un caniveau. " +
      'Prévoyez leurs médicaments et de quoi les garder au sec.',
  },
  {
    mots: ['numero', 'appeler', 'pompier', 'police', 'samu', 'ambulance', 'telephone', 'urgence'],
    reponse: 'Sapeurs-pompiers : 180. SAMU : 185. Police : 110, 111 ou 170. Vous pouvez aussi glisser le bouton Urgence de FlowManage : il envoie votre position aux secours.',
  },
  {
    mots: ['badge', 'point', 'grade', 'niveau', 'classement', 'meilleur citoyen', 'gagner', 'avatar', 'personnage'],
    reponse:
      "Vous gagnez des points quand vous aidez : 5 pour un signalement d'inondation, 20 de plus s'il est confirmé, 15 pour un point noir validé et 2 quand vous confirmez celui d'un voisin. " +
      'Votre personnage change de tenue à chaque grade. Un faux signalement fait perdre des points.',
  },
  {
    mots: ['signaler', 'signalement', 'signale', 'photo', 'application', 'flowmanage', 'comment ca marche', 'utiliser'],
    reponse: "Touchez l'appareil photo en bas, puis choisissez « L'eau monte » ou « Un point noir ». Prenez une photo, vérifiez l'endroit et envoyez. Sans réseau, le signalement part tout seul plus tard.",
  },
  {
    mots: ['eau', 'inondation', 'inonde', 'inondee', 'monte', 'crue', 'maison', 'pluie', 'pleut', 'chez moi'],
    reponse:
      "Si l'eau monte : allez en hauteur avec votre famille, coupez le courant si vous pouvez le faire sans toucher l'eau, prenez votre sac d'urgence et ne traversez pas l'eau. " +
      "Si elle entre chez vous ou si quelqu'un est en danger, appelez le 180.",
  },
];

export const QUESTION_ALERTES = ['alerte', 'meteo', 'risque', 'va pleuvoir', 'danger dans', 'mon quartier', 'ma commune', 'aujourd hui', 'demain'];

export const estUnDanger = (question: string) => contient(normaliser(question), DANGER.mots);
export const parleDesAlertes = (question: string) => contient(normaliser(question), QUESTION_ALERTES);

export function repondre(question: string): string {
  const texte = normaliser(question);
  if (contient(texte, DANGER.mots)) return DANGER.reponse;
  if (/^\W*(bonjour|bonsoir|salut|hello|coucou|merci)\b/.test(texte) && texte.split(/\s+/).length <= 4) {
    return "Bonjour ! Dites-moi ce qui se passe : l'eau monte, vous préparez la saison des pluies, vous voulez signaler un caniveau… Je vous réponds en quelques phrases.";
  }
  const sujet = SUJETS.find((s) => contient(texte, s.mots));
  return (
    sujet?.reponse ??
    "Je n'ai pas bien compris. Je réponds sur les inondations : quoi faire quand l'eau monte, préparer son sac, l'électricité, l'eau potable, les caniveaux bouchés ou l'application. En cas de danger, appelez le 180."
  );
}
