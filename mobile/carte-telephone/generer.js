// Recopie Leaflet dans un fichier que l'app peut embarquer : node carte-telephone/generer.js
// (à relancer après une mise à jour de leaflet)
const fs = require('fs');
const path = require('path');
const lire = (f) => fs.readFileSync(path.join(__dirname, '../node_modules/leaflet/dist', f), 'utf8').replace(/\/\/# sourceMappingURL=.*/g, '');
const { version } = require('leaflet/package.json');
fs.writeFileSync(
  path.join(__dirname, 'leaflet.js'),
  `// Fichier généré par generer.js : Leaflet ${version} (licence BSD-2-Clause)\nexport const JS = ${JSON.stringify(lire('leaflet.js'))};\nexport const CSS = ${JSON.stringify(lire('leaflet.css'))};\n`,
);
