import { Controller, Get, Header, Query, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiProduces, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Roles } from '../common/decorators.js';
import { versExcel } from './excel.js';
import { versPdf } from './pdf.js';
import { RapportsService } from './rapports.service.js';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

class FiltreRapportDto {
  /** Premier jour inclus, AAAA-MM-JJ (défaut : 90 derniers jours) */
  @IsOptional() @Matches(JOUR, { message: 'Date de début attendue : AAAA-MM-JJ' }) debut?: string;
  /** Dernier jour inclus */
  @IsOptional() @Matches(JOUR, { message: 'Date de fin attendue : AAAA-MM-JJ' }) fin?: string;
  @IsOptional() @IsString() @MaxLength(80) commune?: string;
}

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const nomFichier = (ext: string, debut: Date, fin: Date) =>
  `attachment; filename="flowmanage-${debut.toISOString().slice(0, 10)}-${fin.toISOString().slice(0, 10)}.${ext}"`;

@ApiTags('rapports')
@ApiBearerAuth()
@Roles('AUTORITE', 'ADMIN')
@Controller('rapports')
export class RapportsController {
  constructor(private readonly rapports: RapportsService) {}

  /** Tableau de bord de la mairie (sans les listes détaillées, réservées aux exports) */
  @Get()
  async resume(@Query() f: FiltreRapportDto) {
    const { inondations: _i, pointsNoirs: _p, zones: _z, ...resume } = await this.rapports.construire(f);
    return resume;
  }

  @Get('export.xlsx')
  @ApiProduces(XLSX)
  @Header('Cache-Control', 'no-store')
  async excel(@Query() f: FiltreRapportDto) {
    const r = await this.rapports.construire(f);
    return new StreamableFile(await versExcel(r), {
      type: XLSX,
      disposition: nomFichier('xlsx', r.periode.debut, r.periode.fin),
    });
  }

  @Get('export.pdf')
  @ApiProduces('application/pdf')
  @Header('Cache-Control', 'no-store')
  async pdf(@Query() f: FiltreRapportDto) {
    const r = await this.rapports.construire(f);
    return new StreamableFile(await versPdf(r), {
      type: 'application/pdf',
      disposition: nomFichier('pdf', r.periode.debut, r.periode.fin),
    });
  }
}
