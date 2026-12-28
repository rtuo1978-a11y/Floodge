/** Une image par conseil, dessinée aux couleurs de FlowManage : elle se comprend sans lire. */
import type { ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Rect, Text as SvgTexte } from 'react-native-svg';
import { polices } from '../theme';
import { DessinPersonnage } from './Personnage';

const M = '#123A66';
const CIEL = '#7CCBF7';
const VIF = '#4DB2EE';
const EAU = '#2A93DD';
const PALE = '#DDF1FD';
const B = '#FFFFFF';
const VERT = '#2E7D32';
const OR = '#FFC53D';
const ORANGE = '#F07A24';
const ROUGE = '#C62828';

const Perso = ({ x, y, e = 1, g = 0, t = [0, 0, 0, 0] }: { x: number; y: number; e?: number; g?: number; t?: number[] }) => (
  <G transform={`translate(${x} ${y}) scale(${e})`}>
    <DessinPersonnage traits={{ peau: t[0], coiffure: t[1], accessoire: t[2], haut: t[3] }} grade={g} />
  </G>
);
const Nuage = ({ x, y, e = 1, c = B }: { x: number; y: number; e?: number; c?: string }) => (
  <Path d="M10 34 C-6 34 -4 14 12 16 C14 0 40 -2 44 12 C60 6 70 34 52 34 Z" fill={c} transform={`translate(${x} ${y}) scale(${e})`} />
);
const Pluie = ({ xs, y = 60 }: { xs: number[]; y?: number }) => (
  <G stroke={VIF} strokeWidth={4} strokeLinecap="round">
    {xs.map((x, i) => (
      <Line key={x} x1={x} y1={y + (i % 3) * 14} x2={x - 5} y2={y + 14 + (i % 3) * 14} />
    ))}
  </G>
);
const Vague = ({ y, c = EAU, o = 1 }: { y: number; c?: string; o?: number }) => (
  <Path d={`M0 ${y} C20 ${y - 12} 40 ${y - 12} 60 ${y} S100 ${y + 12} 120 ${y} S160 ${y - 12} 180 ${y} S220 ${y + 12} 240 ${y} S290 ${y - 12} 320 ${y} V200 H0 Z`} fill={c} opacity={o} />
);
const Sol = ({ y = 166, c = '#A8DDB0' }: { y?: number; c?: string }) => <Rect x={0} y={y} width={320} height={200 - y} fill={c} />;
const Maison = ({ x, y, e = 1, mur = B }: { x: number; y: number; e?: number; mur?: string }) => (
  <G transform={`translate(${x} ${y}) scale(${e})`}>
    <Rect x={10} y={40} width={80} height={62} fill={mur} stroke={M} strokeWidth={4} />
    <Path d="M0 44 L50 4 L100 44 Z" fill={M} stroke={M} strokeWidth={4} strokeLinejoin="round" />
    <Rect x={40} y={64} width={22} height={38} rx={3} fill={VIF} stroke={M} strokeWidth={3} />
  </G>
);
const Interdit = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <G transform={`translate(${x} ${y})`} stroke={ROUGE} strokeWidth={r * 0.24} strokeLinecap="round">
    <Circle r={r} fill={B} />
    <Path d={`M${-r * 0.64} ${-r * 0.64} L${r * 0.64} ${r * 0.64}`} />
  </G>
);

const SCENES: Record<string, ReactNode> = {
  kit: (
    <>
      <Sol />
      <Perso x={12} y={40} e={1.15} t={[2, 2, 3, 1]} />
      <Path d="M190 62 C190 34 250 34 250 62" stroke={M} strokeWidth={8} fill="none" />
      <Rect x={160} y={60} width={120} height={112} rx={20} fill={ORANGE} stroke={M} strokeWidth={5} />
      <Rect x={178} y={108} width={84} height={48} rx={10} fill="#FFB454" stroke={M} strokeWidth={4} />
      <Path d="M214 74 H226 V82 H234 V94 H226 V102 H214 V94 H206 V82 H214 Z" fill={B} />
      <Rect x={286} y={118} width={22} height={52} rx={7} fill={CIEL} stroke={M} strokeWidth={4} />
      <Rect x={291} y={106} width={12} height={12} rx={3} fill={M} />
      <Path d="M132 150 H156 L166 142 V170 L156 162 H132 Z" fill={OR} stroke={M} strokeWidth={4} strokeLinejoin="round" />
    </>
  ),
  caniveau: (
    <>
      <Nuage x={30} y={16} /> <Nuage x={226} y={26} e={0.8} />
      <Rect x={0} y={120} width={320} height={80} fill="#B9C7D3" />
      <Path d="M0 142 H320 V182 H0 Z" fill={M} />
      <Path d="M0 156 C40 148 70 164 110 156 S190 148 230 156 S290 164 320 156 V182 H0 Z" fill={VIF} />
      <Perso x={16} y={10} e={1.1} g={2} t={[1, 0, 2, 0]} />
      <Path d="M150 58 L206 150" stroke="#8D5A34" strokeWidth={8} strokeLinecap="round" />
      <Path d="M196 142 L222 134 L230 152 L206 162 Z" fill="#93A5B5" stroke={M} strokeWidth={4} strokeLinejoin="round" />
      <Path d="M240 84 C236 72 296 72 292 84 C304 100 304 132 292 138 H240 C228 132 228 100 240 84 Z" fill={VERT} stroke={M} strokeWidth={5} />
      <Path d="M252 72 L266 80 L280 72" stroke={M} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M256 108 L264 118 L280 98" stroke={B} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  meteo: (
    <>
      <Circle cx={262} cy={52} r={26} fill={OR} />
      <Nuage x={206} y={52} e={1.5} />
      <Pluie xs={[222, 244, 266, 288]} y={112} />
      <Rect x={96} y={20} width={96} height={166} rx={18} fill={M} />
      <Rect x={104} y={34} width={80} height={136} rx={8} fill={B} />
      <Nuage x={112} y={46} c={CIEL} />
      <Pluie xs={[124, 142, 160]} y={86} />
      <Rect x={112} y={126} width={64} height={12} rx={6} fill="#FFB454" />
      <Rect x={112} y={144} width={42} height={10} rx={5} fill={PALE} />
      <Perso x={-14} y={84} t={[3, 6, 1, 3]} />
    </>
  ),
  hauteur: (
    <>
      <Nuage x={24} y={20} /> <Nuage x={250} y={18} e={0.8} />
      <Path d="M70 200 C120 180 130 92 200 92 C270 92 290 170 330 200 Z" fill="#5DB865" />
      <Maison x={162} y={24} e={0.7} />
      <Path d="M84 190 C120 176 128 128 168 104" stroke={B} strokeWidth={8} strokeDasharray="4 14" strokeLinecap="round" fill="none" />
      <Vague y={172} /> <Vague y={184} c={VIF} o={0.7} />
      <Path d="M100 40 V104 M80 60 L100 36 L120 60" stroke={ORANGE} strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  etage: (
    <>
      <Pluie xs={[20, 46, 70, 262, 284, 306]} y={24} />
      <Rect x={86} y={20} width={150} height={180} fill={B} stroke={M} strokeWidth={5} />
      <Rect x={76} y={10} width={170} height={16} rx={5} fill={M} />
      <Rect x={86} y={106} width={150} height={9} fill={M} />
      <Perso x={108} y={24} e={0.68} t={[0, 1, 0, 1]} />
      <Perso x={156} y={36} e={0.58} t={[2, 4, 3, 2]} />
      <Rect x={100} y={78} width={122} height={8} fill={VIF} />
      <Path d="M108 78 V106 M130 78 V106 M152 78 V106 M174 78 V106 M196 78 V106 M216 78 V106" stroke={VIF} strokeWidth={5} />
      <Rect x={106} y={132} width={34} height={40} fill={CIEL} stroke={M} strokeWidth={4} />
      <Rect x={178} y={130} width={36} height={70} fill="#8D5A34" stroke={M} strokeWidth={4} />
      <Vague y={164} o={0.92} />
    </>
  ),
  courant: (
    <>
      <Rect x={0} y={0} width={320} height={200} fill="#CFE8F8" />
      <Rect x={168} y={26} width={112} height={132} rx={14} fill={B} stroke={M} strokeWidth={5} />
      {[186, 216, 246].map((x, i) => (
        <G key={x}>
          <Rect x={x} y={44} width={20} height={48} rx={6} fill={PALE} stroke={M} strokeWidth={3} />
          <Rect x={x + 3} y={i === 1 ? 68 : 68} width={14} height={20} rx={4} fill={i === 1 ? ORANGE : M} />
        </G>
      ))}
      <Path d="M228 102 L208 130 H224 L216 152 L242 122 H226 L236 102 Z" fill={OR} stroke={M} strokeWidth={3} strokeLinejoin="round" />
      <Perso x={14} y={30} e={1.18} t={[4, 7, 0, 3]} />
      <Path d="M112 150 C146 146 168 122 188 98" stroke="#432818" strokeWidth={15} strokeLinecap="round" fill="none" />
      <Rect x={0} y={174} width={320} height={26} fill={CIEL} />
    </>
  ),
  traverser: (
    <>
      <Nuage x={20} y={12} c="#93A5B5" /> <Nuage x={90} y={6} e={1.1} c="#B9C7D3" />
      <Pluie xs={[30, 56, 82, 112, 140]} y={52} />
      <Path d="M36 134 C40 106 60 100 76 98 L92 76 H146 L166 100 C186 102 196 112 196 136 Z" fill={ORANGE} stroke={M} strokeWidth={5} strokeLinejoin="round" />
      <Path d="M98 84 H116 V100 H88 Z M124 84 H142 L154 100 H124 Z" fill={PALE} stroke={M} strokeWidth={3} strokeLinejoin="round" />
      <Vague y={128} /> <Vague y={150} c={VIF} o={0.8} />
      <Interdit x={254} y={78} r={44} />
      <Path d="M20 170 H74 M66 162 L76 170 L66 178 M120 182 H174 M166 174 L176 182 L166 190" stroke={B} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  secours: (
    <>
      <Sol c="#B9C7D3" />
      <Path d="M132 92 H238 V64 H280 L304 98 V160 H132 Z" fill={ROUGE} stroke={M} strokeWidth={5} strokeLinejoin="round" />
      <Path d="M248 74 H274 L288 98 H248 Z" fill={PALE} stroke={M} strokeWidth={3} />
      <Rect x={144} y={76} width={88} height={10} rx={3} fill={B} stroke={M} strokeWidth={3} />
      <Rect x={250} y={52} width={20} height={12} rx={4} fill={VIF} stroke={M} strokeWidth={3} />
      <Path d="M246 42 L238 34 M260 38 V26 M274 42 L282 34" stroke={OR} strokeWidth={5} strokeLinecap="round" />
      {[166, 266].map((x) => (
        <G key={x}>
          <Circle cx={x} cy={162} r={18} fill={M} />
          <Circle cx={x} cy={162} r={7} fill={B} />
        </G>
      ))}
      <SvgTexte x={186} y={138} fontSize={36} fontFamily={polices.titre} fill={B} textAnchor="middle">
        180
      </SvgTexte>
      <Perso x={6} y={50} e={1.08} g={3} t={[0, 0, 0, 0]} />
    </>
  ),
  autorisation: (
    <>
      <Sol />
      <Maison x={176} y={36} e={1.28} mur="#F0F9FF" />
      <Path d="M286 92 L274 108 L284 118 L272 134" stroke={M} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Rect x={150} y={132} width={164} height={18} rx={4} fill={B} stroke={M} strokeWidth={4} />
      <Path d="M166 132 L154 150 M196 132 L184 150 M226 132 L214 150 M256 132 L244 150 M286 132 L274 150" stroke={ORANGE} strokeWidth={9} />
      <Path d="M168 150 V178 M296 150 V178" stroke={M} strokeWidth={7} strokeLinecap="round" />
      <Perso x={18} y={42} e={1.12} g={2} t={[1, 5, 2, 3]} />
      <Path d="M128 126 V88" stroke="#5B3722" strokeWidth={14} strokeLinecap="round" />
      <Circle cx={128} cy={78} r={12} fill="#5B3722" />
      <Path d="M120 72 V58 M126 70 V54 M132 70 V55 M137 73 V60" stroke="#5B3722" strokeWidth={5.6} strokeLinecap="round" />
    </>
  ),
  hygiene: (
    <>
      <Path d="M36 40 H132 C160 40 164 62 164 80 H138 C138 68 132 66 122 66 H36 Z" fill="#93A5B5" stroke={M} strokeWidth={5} strokeLinejoin="round" />
      <Rect x={72} y={18} width={34} height={22} rx={6} fill={VIF} stroke={M} strokeWidth={5} />
      <Path d="M144 82 H158 V150 H144 Z" fill={VIF} opacity={0.85} />
      <Path d="M70 132 C92 112 130 120 162 132 C190 142 200 152 214 150" stroke="#8D5A34" strokeWidth={22} strokeLinecap="round" fill="none" />
      <Path d="M76 158 C110 144 150 150 206 172" stroke="#A9713F" strokeWidth={20} strokeLinecap="round" fill="none" />
      {[[112, 116, 12], [136, 108, 9], [174, 124, 13], [190, 106, 8], [92, 108, 7]].map(([x, y, r]) => (
        <Circle key={`${x}`} cx={x} cy={y} r={r} fill={B} stroke={CIEL} strokeWidth={3} />
      ))}
      <Rect x={234} y={66} width={52} height={104} rx={14} fill={PALE} stroke={M} strokeWidth={5} />
      <Rect x={248} y={46} width={24} height={20} rx={5} fill={M} />
      <Path d="M260 96 C250 110 246 118 246 126 a14 14 0 0 0 28 0 C274 118 270 110 260 96 Z" fill={EAU} />
      <Circle cx={288} cy={56} r={18} fill={VERT} stroke={B} strokeWidth={4} />
      <Path d="M280 56 L286 63 L297 49" stroke={B} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  photo: (
    <>
      <Sol y={150} />
      <Maison x={14} y={40} e={1.16} />
      <Path d="M36 96 L50 112 L42 124 L56 140" stroke={M} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Vague y={164} o={0.9} />
      <Rect x={136} y={36} width={150} height={104} rx={18} fill={M} />
      <Rect x={148} y={48} width={126} height={80} rx={8} fill={PALE} />
      <G transform="translate(170 50)">
        <Maison x={6} y={2} e={0.72} />
      </G>
      <Path d="M148 112 C170 102 190 122 212 112 S254 102 274 112 V120 Q274 128 266 128 H156 Q148 128 148 120 Z" fill={VIF} />
      <Circle cx={211} cy={150} r={20} fill={B} stroke={M} strokeWidth={5} />
      <Circle cx={211} cy={150} r={11} fill={ORANGE} />
      <Path d="M290 30 L302 18 M296 48 H312 M276 22 V6" stroke={OR} strokeWidth={6} strokeLinecap="round" />
    </>
  ),
};

const CHOIX: [RegExp, string][] = [
  [/kit|sac/i, 'kit'],
  [/caniveau|ordure/i, 'caniveau'],
  [/m[ée]t[ée]o|bulletin/i, 'meteo'],
  [/rep[ée]rer|lieu/i, 'hauteur'],
  [/hauteur|[ée]tage/i, 'etage'],
  [/[ée]lectricit|courant/i, 'courant'],
  [/travers/i, 'traverser'],
  [/secours|appeler/i, 'secours'],
  [/autoris|attendre/i, 'autorisation'],
  [/hygi|boire|eau/i, 'hygiene'],
  [/signal|d[ée]g[âa]t|photo/i, 'photo'],
];

export function IllustrationConseil({ titre, hauteur = 200 }: { titre: string; hauteur?: number }) {
  const cle = CHOIX.find(([r]) => r.test(titre))?.[1] ?? 'meteo';
  return (
    <Svg width="100%" height={hauteur} viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <Rect width={320} height={200} fill="#BFE4FA" />
      {SCENES[cle]}
    </Svg>
  );
}
