import { Injectable } from '@nestjs/common';
import { pointDansGeometrie, type Point } from '../common/geo.js';
import type { NiveauRisque } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CarteClient } from './carte.client.js';

export interface Lieu {
  zoneId: string | null;
  niveauZone: NiveauRisque | null;
  commune: string | null;
}

/** Commune et zone à risque d'un point : service cartographie si disponible, sinon zones de la base. */
@Injectable()
export class LocalisationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly carte: CarteClient,
  ) {}

  async localiser(p: Point): Promise<Lieu> {
    const loc = await this.carte.localiser(p);
    if (loc) {
      const zone = loc.zone
        ? await this.prisma.zoneRisque.findUnique({
            where: { code: loc.zone.code },
            select: { id: true, niveau: true },
          })
        : null;
      return {
        zoneId: zone?.id ?? null,
        niveauZone: zone?.niveau ?? null,
        commune: loc.commune ?? loc.zone?.commune ?? null,
      };
    }
    const zones = await this.prisma.zoneRisque.findMany({
      select: { id: true, commune: true, niveau: true, geometrie: true },
    });
    const zone = zones.find((z) => pointDansGeometrie(p, z.geometrie));
    return {
      zoneId: zone?.id ?? null,
      niveauZone: zone?.niveau ?? null,
      commune: zone?.commune ?? null,
    };
  }
}
