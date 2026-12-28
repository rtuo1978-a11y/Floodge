import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useRef, useState } from 'react';
import { Platform } from 'react-native';
import { haptique } from './haptique';
import { arreterLecture } from './voix';

const MESSAGES: Record<string, string> = {
  'not-allowed': 'Autorisez le micro pour parler, ou écrivez votre question.',
  'no-speech': "Je n'ai rien entendu. Réessayez, ou écrivez votre question.",
  'speech-timeout': "Je n'ai rien entendu. Réessayez, ou écrivez votre question.",
  network: 'La dictée a besoin du réseau. Écrivez votre question.',
};

/** Micro : la parole devient du texte, puis `onFin` reçoit la phrase complète. */
export function useDictee(onTexte: (t: string) => void, onFin: (t: string) => void) {
  const [ecoute, setEcoute] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const dernier = useRef('');

  useSpeechRecognitionEvent('start', () => setEcoute(true));
  useSpeechRecognitionEvent('result', (e) => {
    const t = e.results[0]?.transcript ?? '';
    if (!t) return;
    dernier.current = t;
    onTexte(t);
  });
  useSpeechRecognitionEvent('end', () => {
    setEcoute(false);
    const t = dernier.current.trim();
    dernier.current = '';
    if (t) onFin(t);
  });
  useSpeechRecognitionEvent('error', (e) => {
    setEcoute(false);
    if (e.error !== 'aborted') setMessage(MESSAGES[e.error] ?? 'La dictée ne marche pas ici. Écrivez votre question.');
  });

  async function basculer() {
    setMessage(null);
    haptique.appui();
    if (ecoute) return ExpoSpeechRecognitionModule.stop();
    try {
      void arreterLecture();
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        return setMessage(Platform.OS === 'web' ? 'Ce navigateur ne permet pas de parler. Écrivez votre question.' : "La dictée n'est pas installée sur ce téléphone. Écrivez votre question.");
      }
      if (Platform.OS !== 'web' && !(await ExpoSpeechRecognitionModule.requestPermissionsAsync()).granted) return setMessage(MESSAGES['not-allowed']);
      dernier.current = '';
      ExpoSpeechRecognitionModule.start({ lang: 'fr-FR', interimResults: true, continuous: false });
    } catch {
      setMessage('La dictée ne marche pas ici. Écrivez votre question.');
    }
  }
  return { ecoute, message, basculer };
}
