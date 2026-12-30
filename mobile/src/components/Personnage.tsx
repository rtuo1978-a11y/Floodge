/**
 * Personnages FlowManage, dessinés pour l'app. Le visage est choisi par l'utilisateur ;
 * la tenue suit son grade : t-shirt, ciré, gilet, casque, puis cape et étoile.
 */
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { grade as gradeDe, lireTraits, type Traits } from '../lib/personnage';
import { couleurs } from '../theme';
import { Medaille, plusRares } from './Badge';

export const PEAUX = ['#8D5A34', '#5B3722', '#A9713F', '#C98F5B', '#432818'];
const OMBRES = ['#74472A', '#472A19', '#8E5C31', '#AE7747', '#321D11'];
export const HAUTS = ['#4DB2EE', '#2E7D32', '#FFB454', '#123A66'];
const CHEVEUX = '#1D1412';
const MARINE = '#123A66';
const ORANGE = '#F07A24';
const OR = '#FFC53D';
const REFLET = '#F4F8E8';

const ETOILE = 'M0 -10 L2.9 -3.6 L9.8 -3 L4.6 1.6 L6.2 8.4 L0 4.7 L-6.2 8.4 L-4.6 1.6 L-9.8 -3 L-2.9 -3.6 Z';

function CheveuxArriere({ c }: { c: number }) {
  if (c === 1) return <Circle cx={60} cy={40} r={31} fill={CHEVEUX} />;
  if (c === 2)
    return (
      <G>
        {[33, 39, 81, 87].map((x) => (
          <G key={x}>
            <Path d={`M${x} 44 V84`} stroke={CHEVEUX} strokeWidth={6} strokeLinecap="round" />
            <Circle cx={x} cy={85} r={3.6} fill={x < 60 ? OR : '#4DB2EE'} />
          </G>
        ))}
      </G>
    );
  if (c === 3) return <Path d="M36 44 V74 M42 38 V80 M78 38 V80 M84 44 V74" stroke={CHEVEUX} strokeWidth={7} strokeLinecap="round" />;
  if (c === 6) return <Circle cx={60} cy={19} r={11} fill={CHEVEUX} />;
  return null;
}

function CheveuxAvant({ c }: { c: number }) {
  if (c === 5) return <Ellipse cx={52} cy={35} rx={7} ry={3.4} fill="#FFFFFF" opacity={0.22} transform="rotate(-24 52 35)" />;
  if (c === 4)
    return (
      <G>
        <Path d="M37 47 C35 18 85 18 83 47 C74 36 46 36 37 47 Z" fill="#1B78BD" />
        <Path d="M41 37 C50 28 70 28 79 37" stroke={OR} strokeWidth={3} fill="none" strokeLinecap="round" />
        <Path d="M56 23 C44 8 40 20 56 25 C52 12 72 6 64 25 C80 20 76 8 63 23 Z" fill="#4DB2EE" />
      </G>
    );
  if (c === 7)
    return (
      <G>
        <Path d="M38 44 C36 20 84 20 82 44 Z" fill="#2E7D32" />
        <Path d="M36 44 C50 37 74 37 93 47 C94 51 90 51 86 50 C70 44 52 44 38 47 Z" fill="#1F5C23" />
        <Circle cx={60} cy={26} r={2.6} fill="#1F5C23" />
      </G>
    );
  if (c === 1) return <Path d="M38 48 C36 24 84 24 82 48 C76 36 68 33 60 33 C52 33 44 36 38 48 Z" fill={CHEVEUX} />;
  if (c === 0) return <Path d="M38 47 C34 22 86 22 82 47 C80 40 76 36 70 36 H50 C44 36 40 40 38 47 Z" fill={CHEVEUX} />;
  return (
    <G>
      <Path d="M37 48 C34 20 86 20 83 48 C80 38 70 33 60 33 C50 33 40 38 37 48 Z" fill={CHEVEUX} />
      {c === 2 || c === 3 ? <Path d="M51 31 L47 38 M60 30 V34 M69 31 L73 38" stroke="#43302B" strokeWidth={1.8} strokeLinecap="round" /> : null}
    </G>
  );
}

/** Le dessin seul (repère 120 × 120), à poser aussi dans une illustration. */
export function DessinPersonnage({ traits: t, grade: g }: { traits: Traits; grade: number }) {
  const peau = PEAUX[t.peau];
  const ombre = OMBRES[t.peau];
  const haut = HAUTS[t.haut];
  const casque = g >= 3;
  const corps = 'M16 122 C16 98 34 90 50 86 L60 94 L70 86 C86 90 104 98 104 122 Z';
  return (
    <G>
      {g >= 4 ? <Path d="M34 88 C10 94 4 112 2 124 H118 C116 112 110 94 86 88 Z" fill="#1B78BD" /> : null}
      <CheveuxArriere c={t.coiffure} />
      {g === 1 ? <Path d="M34 90 C28 70 40 62 60 62 C80 62 92 70 86 90 Z" fill="#E09A24" /> : null}
      <Path d="M50 66 H70 V88 L60 97 L50 88 Z" fill={ombre} />
      <Path d={corps} fill={g === 1 ? OR : haut} />
      {g === 0 ? <Path d="M50 86 L60 94 L70 86 L72 89 L60 100 L48 89 Z" fill="#FFFFFF" opacity={0.85} /> : null}
      {g === 1 ? (
        <G>
          <Path d="M60 95 V122" stroke="#E09A24" strokeWidth={2.4} />
          <Circle cx={65} cy={104} r={2.2} fill={MARINE} />
          <Circle cx={65} cy={114} r={2.2} fill={MARINE} />
          <Path d="M48 86 L60 95 L72 86 L76 93 L60 104 L44 93 Z" fill="#E09A24" />
        </G>
      ) : null}
      {g >= 2 ? (
        <G>
          <Path d="M30 93 C36 90 44 88 50 86 L58 122 H30 Z M90 93 C84 90 76 88 70 86 L62 122 H90 Z" fill={ORANGE} />
          <Path d="M39 90 L44 122 M81 90 L76 122" stroke={REFLET} strokeWidth={4.5} />
          <Path d="M30 111 H57 M63 111 H90" stroke={REFLET} strokeWidth={5} />
        </G>
      ) : null}
      {g >= 4 ? (
        <G transform="translate(60 108)">
          <Circle r={9} fill={MARINE} />
          <Path d={ETOILE} fill={OR} transform="scale(0.72)" />
        </G>
      ) : null}

      <Circle cx={38.5} cy={53} r={4.6} fill={peau} />
      <Circle cx={81.5} cy={53} r={4.6} fill={peau} />
      <Path d="M39 46 C39 28 81 28 81 46 C82 66 72 78 60 78 C48 78 38 66 39 46 Z" fill={peau} />
      {t.accessoire === 2 ? <Path d="M40 55 C41 72 50 81 60 81 C70 81 79 72 80 55 C77 64 72 65 60 64 C48 65 43 64 40 55 Z" fill={CHEVEUX} /> : null}
      <Ellipse cx={51} cy={51} rx={5} ry={5.6} fill="#FFFFFF" />
      <Ellipse cx={69} cy={51} rx={5} ry={5.6} fill="#FFFFFF" />
      <Circle cx={51.8} cy={51.6} r={3.3} fill="#24150F" />
      <Circle cx={68.2} cy={51.6} r={3.3} fill="#24150F" />
      <Circle cx={53} cy={50.2} r={1.1} fill="#FFFFFF" />
      <Circle cx={69.4} cy={50.2} r={1.1} fill="#FFFFFF" />
      <Path d="M45.5 43 C48 40.6 53 40.6 55.5 42.4 M64.5 42.4 C67 40.6 72 40.6 74.5 43" stroke={CHEVEUX} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d="M57 59.4 C58 61.4 62 61.4 63 59.4" stroke={ombre} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M50.5 65.5 C54 67.2 66 67.2 69.5 65.5 C68 73.4 52 73.4 50.5 65.5 Z" fill="#FFFFFF" stroke="#5E1F1B" strokeWidth={1.4} strokeLinejoin="round" />
      <CheveuxAvant c={casque && t.coiffure !== 1 ? 5 : t.coiffure} />
      {t.accessoire === 1 ? (
        <G fill="#FFFFFF" fillOpacity={0.18} stroke={MARINE} strokeWidth={2.4}>
          <Rect x={43.5} y={44.5} width={14.5} height={13} rx={5.5} />
          <Rect x={62} y={44.5} width={14.5} height={13} rx={5.5} />
          <Path d="M58 50 H62 M43.5 49 L39 48 M76.5 49 L81 48" fill="none" />
        </G>
      ) : null}
      {t.accessoire === 3 ? (
        <G fill={OR}>
          <Circle cx={38} cy={61} r={3.4} />
          <Circle cx={82} cy={61} r={3.4} />
        </G>
      ) : null}
      {casque ? (
        <G>
          <Path d="M36 42 C35 14 85 14 84 42 Z" fill={g >= 4 ? OR : '#FFFFFF'} stroke={MARINE} strokeWidth={2} />
          <Path d="M53 20 C54 28 54 34 54 41 M67 20 C66 28 66 34 66 41" stroke={g >= 4 ? '#E09A24' : '#BFE4FA'} strokeWidth={3} fill="none" />
          <Path d="M32 42 C44 37 76 37 88 42 C89 47 86 47 82 46 C70 42 50 42 38 46 C34 47 31 47 32 42 Z" fill={g >= 4 ? '#E09A24' : '#4DB2EE'} stroke={MARINE} strokeWidth={2} />
          {g >= 4 ? (
            <Path d={ETOILE} fill="#FFFFFF" stroke={MARINE} strokeWidth={1.6} transform="translate(60 29) scale(0.85)" />
          ) : (
            <Circle cx={60} cy={30} r={6} fill={OR} stroke={MARINE} strokeWidth={2} />
          )}
        </G>
      ) : null}
    </G>
  );
}

/**
 * Personnage dans son médaillon. `points` donne la tenue ; `grade` la force (aperçu des grades).
 * `badges` : les plus rares s'accrochent en bas du médaillon, trois en grand, un seul en petit.
 */
export function Personnage({
  nom,
  avatar,
  points = 0,
  grade,
  traits,
  badges,
  taille = 56,
}: {
  nom: string;
  avatar?: string | null;
  points?: number;
  grade?: number;
  traits?: Traits;
  badges?: string[];
  taille?: number;
}) {
  const g = grade ?? gradeDe(points);
  const cadre = [couleurs.bordureForte, couleurs.eauClaire, couleurs.vigilancePlein, couleurs.secondairePlein, OR][g];
  const bord = Math.max(2, taille * 0.045);
  const grand = taille >= 90;
  const medailles = plusRares(badges, grand ? 3 : 1);
  const t = Math.round(taille * (grand ? 0.32 : 0.44));
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: taille, height: taille }}>
      <View style={{ width: taille, height: taille, borderRadius: taille / 2, borderWidth: bord, borderColor: cadre, backgroundColor: '#DCEAFF', overflow: 'hidden' }}>
        <Svg width={taille - bord * 2} height={taille - bord * 2} viewBox="4 4 112 112">
          <DessinPersonnage traits={traits ?? lireTraits(avatar, nom)} grade={g} />
        </Svg>
      </View>
      {medailles.map((code, i) => {
        // Le long du bord : en bas à droite d'abord, puis à gauche, puis en bas au centre
        const angle = (grand ? [38, 142, 90] : [45])[i] * (Math.PI / 180);
        const r = taille * (grand ? 0.5 : 0.46);
        return (
          <View key={code} style={{ position: 'absolute', left: taille / 2 + r * Math.cos(angle) - t / 2, top: taille / 2 + r * Math.sin(angle) - t / 2 }}>
            <Medaille code={code} taille={t} bord />
          </View>
        );
      })}
    </View>
  );
}
