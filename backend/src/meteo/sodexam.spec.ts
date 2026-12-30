import { dateDuFlux, lireCap, liensDuFlux } from './sodexam.js';

const cap = (o: { severity?: string; expires?: string; status?: string; msgType?: string } = {}) => `<?xml version="1.0"?>
<cap:alert xmlns:cap="urn:oasis:names:tc:emergency:cap:1.2"><cap:identifier>ci-1</cap:identifier><cap:sent>2026-06-04T10:00:00+00:00</cap:sent>
<cap:status>${o.status ?? 'Actual'}</cap:status><cap:msgType>${o.msgType ?? 'Alert'}</cap:msgType>
<cap:info><cap:language>en</cap:language><cap:headline>Heavy rain</cap:headline><cap:severity>Severe</cap:severity></cap:info>
<cap:info><cap:language>fr-FR</cap:language><cap:event>Pluie</cap:event><cap:headline>Fortes pluies &amp; orages</cap:headline><cap:severity>${o.severity ?? 'Severe'}</cap:severity>
<cap:expires>${o.expires ?? '2026-06-04T20:00:00+00:00'}</cap:expires><cap:description>Pluies d&#233;j&#224; observées.</cap:description><cap:instruction>Évitez les bas-fonds.</cap:instruction>
<cap:area><cap:areaDesc>Cocody</cap:areaDesc><cap:polygon>5.3,-4.0 5.4,-4.0 5.4,-3.9 5.3,-3.9 5.3,-4.0</cap:polygon></cap:area></cap:info></cap:alert>`;
const midi = new Date('2026-06-04T12:00:00Z');

describe('Alertes officielles de la SODEXAM', () => {
  it('lit la version française, le niveau, la zone et le texte', () => {
    const v = lireCap(cap(), midi)!;
    expect(v).toMatchObject({ id: 'ci-1', titre: 'Fortes pluies & orages', niveau: 'RISQUE', zones: ['Cocody'] });
    expect(v.message).toBe('Pluies déjà observées. Évitez les bas-fonds.');
    expect(v.polygones[0]).toHaveLength(5);
  });

  it('traduit la gravité', () => {
    expect(lireCap(cap({ severity: 'Extreme' }), midi)?.niveau).toBe('DANGER');
    expect(lireCap(cap({ severity: 'Moderate' }), midi)?.niveau).toBe('VIGILANCE');
    expect(lireCap(cap({ severity: 'Minor' }), midi)?.niveau).toBe('INFO');
  });

  it('ignore ce qui est terminé, annulé ou un simple test', () => {
    expect(lireCap(cap({ expires: '2026-06-04T11:00:00Z' }), midi)).toBeNull();
    expect(lireCap(cap({ msgType: 'Cancel' }), midi)).toBeNull();
    expect(lireCap(cap({ status: 'Test' }), midi)).toBeNull();
    expect(lireCap('<html>erreur</html>', midi)).toBeNull();
  });

  it('ne suit que les liens du domaine officiel', () => {
    const item = (l: string) => `<item><title>x</title><link>${l}</link></item>`;
    const bon = 'https://cap-sources.s3.amazonaws.com/ci-sodexam-fr/a.xml';
    expect(liensDuFlux(`<rss>${item(bon)}${item('http://169.254.169.254/')}${item('https://ailleurs.com/a.xml')}${item('??')}</rss>`)).toEqual([bon]);
    expect(dateDuFlux('<rss><lastBuildDate>Fri, 23 May 2025 18:42:53 +0000</lastBuildDate></rss>')).toBe('2025-05-23T18:42:53.000Z');
    expect(liensDuFlux('<rss><channel><title>vide</title></channel></rss>')).toEqual([]);
  });
});
