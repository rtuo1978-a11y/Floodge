import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles, UtilisateurCourant, type UtilisateurConnecte } from '../common/decorators.js';
import { FiltreInterventionsDto, MotifDto, PreuveDto } from './dto.js';
import { InterventionsService } from './interventions.service.js';

/** Le contrôle « est-ce mon organisation ? » se fait dans le service, pas seulement par le rôle. */
@ApiTags('interventions')
@ApiBearerAuth()
@Roles('PARTENAIRE', 'AUTORITE', 'ADMIN')
@Controller('interventions')
export class InterventionsController {
  constructor(private readonly interventions: InterventionsService) {}

  @Get()
  miennes(@Query() f: FiltreInterventionsDto, @UtilisateurCourant() u: UtilisateurConnecte) {
    return this.interventions.miennes(u, f.statut);
  }

  @Patch(':id/commencer')
  commencer(@Param('id', ParseUUIDPipe) id: string, @UtilisateurCourant() u: UtilisateurConnecte) {
    return this.interventions.commencer(id, u);
  }

  @Patch(':id/refuser')
  refuser(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MotifDto, @UtilisateurCourant() u: UtilisateurConnecte) {
    return this.interventions.refuser(id, dto.motif, u);
  }

  @Post(':id/preuve')
  prouver(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PreuveDto, @UtilisateurCourant() u: UtilisateurConnecte) {
    return this.interventions.prouver(id, dto, u);
  }

  @Roles('AUTORITE', 'ADMIN')
  @Patch(':id/renvoyer')
  renvoyer(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MotifDto, @UtilisateurCourant() u: UtilisateurConnecte) {
    return this.interventions.renvoyer(id, dto.motif, u);
  }
}
