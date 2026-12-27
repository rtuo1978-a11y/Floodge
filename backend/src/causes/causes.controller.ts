import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Interne, Public, Roles, UtilisateurCourant, type UtilisateurConnecte } from '../common/decorators.js';
import { StockageService } from '../integrations/stockage.service.js';
import { CausesService } from './causes.service.js';
import { CreerCauseDto, FiltreCausesDto, ModererCauseDto, TransmettreCauseDto } from './dto.js';

@ApiTags('causes (points noirs)')
@ApiBearerAuth()
@Controller()
export class CausesController {
  constructor(
    private readonly causes: CausesService,
    private readonly stockage: StockageService,
  ) {}

  /** Photo du point noir, ou preuve de traitement (multipart, champ "photo") → { url } */
  @Post('causes/photo')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: 8 * 1024 * 1024 } }))
  async envoyerPhoto(@UploadedFile() photo?: Express.Multer.File) {
    if (!photo) throw new BadRequestException('Aucune photo reçue (champ "photo")');
    return { url: await this.stockage.enregistrerPhoto(photo, 'causes') };
  }

  @Post('causes')
  creer(@Body() dto: CreerCauseDto, @UtilisateurCourant() u: UtilisateurConnecte) {
    return this.causes.creer(dto, u.id);
  }

  /** Couche « points noirs » de la carte : seulement les dossiers vérifiés, sans l'auteur. */
  @Public()
  @Get('causes')
  lister(@Query() f: FiltreCausesDto) {
    return this.causes.lister(f);
  }

  @Get('causes/miennes')
  miennes(@UtilisateurCourant() u: UtilisateurConnecte) {
    return this.causes.miennes(u.id);
  }

  @Public()
  @Get('causes/bilan')
  bilan(@Query('commune') commune?: string) {
    return this.causes.bilan(commune || undefined);
  }

  @Roles('AUTORITE', 'ADMIN')
  @Get('causes/gestion')
  gestion(@Query() f: FiltreCausesDto) {
    return this.causes.gestion(f);
  }

  @Public()
  @Get('causes/:id')
  trouver(@Param('id', ParseUUIDPipe) id: string, @UtilisateurCourant() u?: UtilisateurConnecte) {
    return this.causes.trouver(id, u);
  }

  @Roles('AUTORITE', 'ADMIN')
  @Patch('causes/:id/moderation')
  moderer(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ModererCauseDto, @UtilisateurCourant() u: UtilisateurConnecte) {
    return this.causes.moderer(id, dto, u);
  }

  @Roles('AUTORITE', 'ADMIN')
  @Post('causes/:id/transmettre')
  transmettre(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransmettreCauseDto,
    @UtilisateurCourant() u: UtilisateurConnecte,
  ) {
    return this.causes.transmettre(id, dto, u);
  }

  @Roles('AUTORITE', 'ADMIN')
  @Patch('causes/:id/cloturer')
  cloturer(@Param('id', ParseUUIDPipe) id: string, @UtilisateurCourant() u: UtilisateurConnecte) {
    return this.causes.cloturer(id, u);
  }

  /** Pour le service cartographie (calcul du risque) */
  @Interne()
  @Get('interne/causes/actives')
  actives() {
    return this.causes.actifs();
  }
}
