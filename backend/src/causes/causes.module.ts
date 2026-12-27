import { Module } from '@nestjs/common';
import { CausesController } from './causes.controller.js';
import { CausesService } from './causes.service.js';
import { InterventionsController } from './interventions.controller.js';
import { InterventionsService } from './interventions.service.js';
import { OrganisationsController } from './organisations.controller.js';

/** Points noirs : signaler, vérifier, transmettre, intervenir, prouver, clôturer. */
@Module({
  controllers: [CausesController, InterventionsController, OrganisationsController],
  providers: [CausesService, InterventionsService],
})
export class CausesModule {}
