import { Controller, Get, Query, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsLatitude, IsLongitude, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { Public } from '../common/decorators.js';
import { MeteoService } from '../meteo/meteo.service.js';
import { LieuxService } from './lieux.service.js';

class EndroitDto {
  @Type(() => Number) @IsLatitude() latitude: number;
  @Type(() => Number) @IsLongitude() longitude: number;
}

class RechercheDto {
  @IsString() @MaxLength(80) q: string;
  @IsOptional() @IsIn(['1']) rapide?: string;
}

@ApiTags('lieux')
@Controller()
export class LieuxController {
  constructor(
    private readonly lieux: LieuxService,
    private readonly meteo: MeteoService,
  ) {}

  /** Recherche d'un quartier, d'une rue, d'un marché… ?q=palmeraie (&rapide=1 pendant la frappe) */
  @Public()
  @Get('lieux')
  chercher(@Query() d: RechercheDto) {
    return this.lieux.chercher(d.q, d.rapide === '1');
  }

  /** Ce qui se passe à un endroit : niveau, signalements proches, alertes, vigilances SODEXAM. */
  @Public()
  @Get('lieux/situation')
  situation(@Query() p: EndroitDto) {
    return this.lieux.situation(p);
  }

  /** Météo actuelle et prévisions d'un endroit. */
  @Public()
  @Get('meteo')
  async lireMeteo(@Query() p: EndroitDto) {
    const m = await this.meteo.lire(p);
    if (!m) throw new ServiceUnavailableException('Météo indisponible pour le moment');
    return { ...m, source: 'Open-Meteo' };
  }
}
