// Faux serveur pour l'essai automatique : un compte et une grande zone au centre d'Abidjan.
const http = require('http');
const user = { id: 'u1', nom: 'Essai', email: 'essai@flowmanage.test', telephone: null, role: 'CITOYEN', commune: 'Cocody', points: 0, createdAt: new Date().toISOString(), badges: [] };
const c = [[-4.1, 5.26], [-3.92, 5.26], [-3.92, 5.43], [-4.1, 5.43], [-4.1, 5.26]];
const zone = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [c] }, properties: { id: 'z1', code: 'ESSAI', nom: 'Zone essai', commune: 'Cocody', niveau: 'ELEVE', score: 70, estDemo: true } };
const reponses = { '/auth/connexion': { accessToken: 'essai', user }, '/utilisateurs/moi': user, '/conseils': [{ id: 'c1', moment: 'AVANT', titre: 'Préparer un kit', contenu: 'Eau, lampe, papiers.' }, { id: 'c2', moment: 'PENDANT', titre: 'Ne pas traverser', contenu: 'Faites demi-tour.' }], '/ia/chat': { reponse: 'Montez en hauteur.', source: 'essai' }, '/zones': { type: 'FeatureCollection', features: [zone] } };
http
  .createServer((req, res) => {
    const chemin = req.url.split('?')[0].replace('/api/v1', '');
    console.log(req.method, chemin);
    req.resume();
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(reponses[chemin] ?? []));
  })
  .listen(3999);
