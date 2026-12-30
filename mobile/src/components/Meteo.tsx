/** Météo : dessin du ciel, fond d'eau et pluie des prochaines heures. */
import { Droplets, Umbrella, Wind, type LucideIcon } from 'lucide-react-native';
import { useId, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { CIELS, heureAbidjan, jourCourt } from '../lib/format';
import type { Ciel, Meteo } from '../lib/types';
import { couleurs, espace, rayon, selonMode } from '../theme';
import { Vagues } from './Eau';
import { Texte } from './ui';

const SOLEIL = '#FFCB3D';
const NUAGE = 'M20 47 a13 13 0 0 1 2.5 -25.8 A18 18 0 0 1 56 25 A11.5 11.5 0 0 1 55 47 Z';

/** Le ciel en un dessin. `surClair` : nuages plus foncés pour rester visibles sur du blanc. */
export function IconeCiel({ ciel, jour = true, taille = 48, surClair = false }: { ciel: Ciel; jour?: boolean; taille?: number; surClair?: boolean }) {
  const nuage = surClair ? '#A9C1E8' : '#FFFFFF';
  const nuageFond = surClair ? '#CFDDF4' : '#C9DCFF';
  const goutte = surClair ? '#1F7BEA' : '#9CC9FF';
  const astre = (cx: number, cy: number, r: number) =>
    jour ? (
      <G>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return <Line key={i} x1={cx + Math.cos(a) * (r + 4)} y1={cy + Math.sin(a) * (r + 4)} x2={cx + Math.cos(a) * (r + 9)} y2={cy + Math.sin(a) * (r + 9)} stroke={SOLEIL} strokeWidth={3.4} strokeLinecap="round" />;
        })}
        <Circle cx={cx} cy={cy} r={r} fill={SOLEIL} />
      </G>
    ) : (
      <Path d={`M${cx + r * 0.2} ${cy - r} A${r} ${r} 0 1 0 ${cx + r} ${cy + r * 0.35} A${r * 0.8} ${r * 0.8} 0 0 1 ${cx + r * 0.2} ${cy - r} Z`} fill={surClair ? '#F0B429' : '#FFE29A'} />
    );
  const gouttes = (n: number, long: number) =>
    Array.from({ length: n }, (_, i) => {
      const x = 22 + (i * 32) / Math.max(1, n - 1);
      return <Line key={i} x1={x} y1={53} x2={x - 3} y2={53 + long} stroke={goutte} strokeWidth={3.6} strokeLinecap="round" />;
    });
  return (
    <Svg width={taille} height={taille} viewBox="0 0 74 74" accessibilityLabel={CIELS[ciel]}>
      {ciel === 'SOLEIL' ? astre(37, 37, 16) : null}
      {ciel === 'NUAGES' ? <G>{astre(50, 22, 11)}<Path d={NUAGE} fill={nuage} transform="translate(-4 12)" /></G> : null}
      {ciel === 'COUVERT' ? <G><Path d={NUAGE} fill={nuageFond} transform="translate(12 2) scale(.85)" /><Path d={NUAGE} fill={nuage} transform="translate(-4 14)" /></G> : null}
      {ciel === 'BRUME' ? [24, 36, 48].map((y, i) => <Line key={y} x1={i === 1 ? 10 : 18} y1={y} x2={i === 1 ? 58 : 66} y2={y} stroke={nuage} strokeWidth={6} strokeLinecap="round" />) : null}
      {ciel === 'BRUINE' ? <G><Path d={NUAGE} fill={nuage} />{gouttes(3, 6)}</G> : null}
      {ciel === 'PLUIE' ? <G><Path d={NUAGE} fill={nuage} />{gouttes(3, 13)}</G> : null}
      {ciel === 'FORTE_PLUIE' ? <G><Path d={NUAGE} fill={nuage} />{gouttes(5, 17)}</G> : null}
      {ciel === 'ORAGE' ? <G><Path d={NUAGE} fill={nuage} /><Path d="M40 40 L30 56 H38 L33 70 L50 51 H41 L47 40 Z" fill={SOLEIL} /></G> : null}
    </Svg>
  );
}

/** Dégradé d'eau profonde avec ses vagues, derrière le haut des écrans. */
export function FondEau({ children, style, vagues = 64 }: { children: ReactNode; style?: StyleProp<ViewStyle>; vagues?: number }) {
  const id = `eau${useId().replace(/\W/g, '')}`;
  return (
    <View style={[{ backgroundColor: couleurs.eauHaut, overflow: 'hidden' }, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
            <Stop offset="0" stopColor={couleurs.eauHaut} />
            <Stop offset="1" stopColor={couleurs.eauBas} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <View style={[styles.vagues, { height: vagues + 26 }]} pointerEvents="none">
        <Vagues hauteur={vagues + 26} couleur="#FFFFFF" opacite={0.07} dureeMs={11000} sens={-1} amplitude={11} />
      </View>
      <View style={[styles.vagues, { height: vagues }]} pointerEvents="none">
        <Vagues hauteur={vagues} couleur="#FFFFFF" opacite={0.09} dureeMs={8000} amplitude={9} />
      </View>
      {children}
    </View>
  );
}

function Mesure({ icone: Icone, valeur, libelle }: { icone: LucideIcon; valeur: string; libelle: string }) {
  return (
    <View style={styles.mesure} accessible accessibilityLabel={`${libelle} : ${valeur}`}>
      <Icone size={20} color={couleurs.surEauDoux} strokeWidth={2.2} />
      <View>
        <Texte variante="corpsGras" couleur="#FFFFFF" style={{ lineHeight: 20 }}>
          {valeur}
        </Texte>
        <Texte variante="legende" couleur={couleurs.surEauDoux} style={{ fontFamily: undefined }}>
          {libelle}
        </Texte>
      </View>
    </View>
  );
}

/** Température en grand, ciel, et trois mesures. À poser sur <FondEau>. */
export function MeteoMaintenant({ meteo }: { meteo: Meteo }) {
  const m = meteo.maintenant;
  const chance = Math.max(0, ...meteo.heures.slice(0, 6).map((h) => h.probabilite));
  return (
    <View style={{ gap: espace.m }}>
      <View style={styles.maintenant} accessible accessibilityLabel={`${m.temperature} degrés, ${CIELS[m.ciel]}, ressenti ${m.ressenti} degrés`}>
        <View>
          <Texte variante="affiche" couleur="#FFFFFF" style={styles.degres}>
            {m.temperature}°
          </Texte>
          <Texte variante="corpsGras" couleur="#FFFFFF">
            {CIELS[m.ciel]}
          </Texte>
          <Texte variante="petit" couleur={couleurs.surEauDoux}>
            Ressenti {m.ressenti}°
          </Texte>
        </View>
        <IconeCiel ciel={m.ciel} jour={m.jour} taille={132} />
      </View>
      <View style={styles.mesures}>
        <Mesure icone={Umbrella} valeur={`${chance} %`} libelle="Pluie, 6 h" />
        <Mesure icone={Droplets} valeur={`${m.humidite} %`} libelle="Humidité" />
        <Mesure icone={Wind} valeur={`${m.ventKmh} km/h`} libelle="Vent" />
      </View>
    </View>
  );
}

/** Pluie heure par heure : la hauteur du trait bleu suit la chance de pluie. */
export function PluieHeures({ meteo, nombre = 12 }: { meteo: Meteo; nombre?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.heures} accessibilityLabel="Pluie heure par heure">
      {meteo.heures.slice(0, nombre).map((h, i) => (
        <View key={h.heure} style={styles.heure} accessible accessibilityLabel={`${i ? heureAbidjan(h.heure) : 'Maintenant'} : ${h.temperature} degrés, ${h.probabilite} % de chance de pluie`}>
          <Texte variante="legende" couleur={i ? couleurs.texteSecondaire : couleurs.primaire}>
            {i ? heureAbidjan(h.heure) : 'Maint.'}
          </Texte>
          <IconeCiel ciel={h.ciel} jour={h.jour} taille={32} surClair />
          <View style={styles.tube}>
            <View style={{ height: `${Math.max(4, h.probabilite)}%`, borderRadius: rayon.rond, backgroundColor: h.probabilite >= 20 ? couleurs.eauProfonde : couleurs.bordureForte }} />
          </View>
          <Texte variante="legende">{h.probabilite} %</Texte>
        </View>
      ))}
    </ScrollView>
  );
}

/** Les prochains jours, une ligne chacun. */
export function Jours({ meteo }: { meteo: Meteo }) {
  return (
    <View>
      {meteo.jours.map((j, i) => (
        <View key={j.date} style={[styles.jour, i ? { borderTopWidth: 1, borderTopColor: couleurs.bordure } : null]} accessible accessibilityLabel={`${jourCourt(j.date, i)} ${CIELS[j.ciel]}, ${j.min} à ${j.max} degrés, ${j.pluieMm} millimètres de pluie`}>
          <Texte variante="corpsGras" style={{ width: 48 }}>
            {jourCourt(j.date, i)}
          </Texte>
          <IconeCiel ciel={j.ciel} taille={34} surClair />
          <Texte variante="petit" couleur={couleurs.texteSecondaire} style={{ flex: 1 }} numberOfLines={1}>
            {j.pluieMm >= 1 ? `${Math.round(j.pluieMm)} mm de pluie` : CIELS[j.ciel]}
          </Texte>
          <Texte variante="corps">
            <Texte variante="corpsGras">{j.max}°</Texte>  {j.min}°
          </Texte>
        </View>
      ))}
    </View>
  );
}

const styles = selonMode(() =>
  StyleSheet.create({
    vagues: { position: 'absolute', left: 0, right: 0, bottom: 0 },
    maintenant: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    degres: { fontSize: 84, lineHeight: 92, letterSpacing: -4 },
    mesures: { flexDirection: 'row', gap: espace.s },
    mesure: { flex: 1, gap: espace.s, borderRadius: rayon.l, borderWidth: 1, borderColor: couleurs.verreBord, backgroundColor: couleurs.verre, padding: espace.sm },
    heures: { gap: espace.xs, paddingHorizontal: espace.xs },
    heure: { width: 56, alignItems: 'center', gap: espace.xs },
    tube: { width: 8, height: 56, borderRadius: rayon.rond, backgroundColor: couleurs.surfaceAlt, justifyContent: 'flex-end', overflow: 'hidden' },
    jour: { flexDirection: 'row', alignItems: 'center', gap: espace.sm, minHeight: 54 },
  }),
);
