// Remplace les modules qui n'existent pas partout
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');
const config = getDefaultConfig(__dirname);
const fichier = (f) => path.resolve(__dirname, f);
const remplacements = {
  web: {
    'react-native-maps': fichier('apercu-web/carte.js'),
    'expo-secure-store': fichier('apercu-web/secure-store.js'),
  },
  // Google Maps sur Android demande une clé payante : sans clé, la carte est celle d'OpenStreetMap
  android: process.env.GOOGLE_MAPS_API_KEY ? {} : { 'react-native-maps': fichier('carte-telephone/index.js') },
};
const original = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const filePath = remplacements[platform]?.[moduleName];
  if (filePath) return { type: 'sourceFile', filePath };
  return (original ?? context.resolveRequest)(context, moduleName, platform);
};
module.exports = config;
