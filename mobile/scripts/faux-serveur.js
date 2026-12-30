// Faux serveur pour l'essai automatique : un compte et une grande zone au centre d'Abidjan.
const http = require('http');
const user = { id: 'u1', nom: 'Essai', email: 'essai@flowmanage.test', telephone: null, role: 'CITOYEN', commune: 'Cocody', points: 0, createdAt: new Date().toISOString(), badges: [] };
const c = [[-4.1, 5.26], [-3.92, 5.26], [-3.92, 5.43], [-4.1, 5.43], [-4.1, 5.26]];
const zone = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [c] }, properties: { id: 'z1', code: 'ESSAI', nom: 'Zone essai', commune: 'Cocody', niveau: 'ELEVE', score: 70, estDemo: true } };
const iso = (h) => new Date(Date.now() + h * 3600000).toISOString();
const meteo = { maintenant: { temperature: 29, ressenti: 34, humidite: 80, ventKmh: 9, pluieMm: 0, ciel: 'NUAGES', jour: true, heure: iso(0) }, heures: Array.from({ length: 24 }, (_, i) => ({ heure: iso(i), temperature: 28, probabilite: i * 4, pluieMm: 0, ciel: 'PLUIE', jour: true })), jours: Array.from({ length: 5 }, (_, i) => ({ date: iso(i * 24), ciel: 'ORAGE', max: 30, min: 24, pluieMm: 4, probabilite: 60 })), pluie: { tombee24h: 0, prevue6h: 1 }, source: 'essai' };
const situation = { niveau: 'CALME', titre: 'Rien à signaler', raison: 'Essai.', lieu: { nom: 'Zone essai', detail: 'Cocody' }, zone: null, rayonM: 1500, signalements: [], alertes: [], pointsNoirs: 0, sodexam: { aJour: false, majLe: null, vigilances: [] }, station: null, actualiseLe: iso(0) };
const badges = [{ code: 'SENTINELLE', nom: 'Sentinelle', description: 'Premier signalement envoyé', obtenuLe: null, fois: 0, valeur: 0, cible: 1 }];
const reponses = { '/meteo': meteo, '/lieux/situation': situation, '/badges/miens': badges, '/classement': { periode: '2026-12', classement: [] }, '/auth/connexion': { accessToken: 'essai', user }, '/utilisateurs/moi': user, '/conseils': [{ id: 'c1', moment: 'AVANT', titre: 'Préparer un kit', contenu: 'Eau, lampe, papiers.' }, { id: 'c2', moment: 'PENDANT', titre: 'Ne pas traverser', contenu: 'Faites demi-tour.' }], '/ia/chat': { reponse: 'Montez en hauteur.', source: 'essai' }, '/zones': { type: 'FeatureCollection', features: [zone] } };
http
  .createServer((req, res) => {
    const chemin = req.url.split('?')[0].replace('/api/v1', '');
    console.log(req.method, chemin);
    req.resume();
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(reponses[chemin] ?? []));
  })
  .listen(3999);
