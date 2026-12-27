import { Injectable, Logger } from '@nestjs/common';
import { AlertesService } from '../alertes/alertes.service.js';
import { LocalisationService } from '../integrations/localisation.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { evaluerPluie } from '../regles/pluie.js';

/** Après chaque import de mesures : une station a-t-elle dépassé un seuil de pluie ? */
@Injectable()
export class PluieService {
  private readonly logger = new Logger(PluieService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly localisation: LocalisationService,
    private readonly alertes: AlertesService,
  ) {}

  async verifierSeuils(codes: string[], maintenant = new Date()) {
    const proposees: string[] = [];
    for (const code of new Set(codes)) {
      try {
        const mesures = await this.prisma.observationMeteo.findMany({
          where: {
            stationCode: code,
            observeLe: { gte: new Date(maintenant.getTime() - 30 * 3_600_000) },
          },
          orderBy: { observeLe: 'desc' },
        });
        const d = evaluerPluie(mesures, maintenant);
        if (!d) continue;
        const { latitude, longitude, stationNom } = mesures[0];
        const { commune } = await this.localisation.localiser({
          latitude,
          longitude,
        });
        const alerte = await this.alertes.proposerPluie({ code, nom: stationNom, commune, position: { latitude, longitude } }, d);
        if (alerte) {
          proposees.push(alerte.id);
          this.logger.log(`Seuil de pluie dépassé (${code}, ${d.cumulMm} mm / ${d.fenetreH} h) → ${d.niveau}`);
        }
      } catch (e) {
        // Une station en erreur ne bloque ni l'import ni les autres stations
        this.logger.error(`Seuils de pluie ${code} : ${(e as Error).message}`);
      }
    }
    return proposees;
  }
}
