import { Module } from '@nestjs/common';
import { RapportsController } from './rapports.controller.js';
import { RapportsService } from './rapports.service.js';

/** Tableau de bord et exports PDF / Excel pour la mairie. */
@Module({ controllers: [RapportsController], providers: [RapportsService] })
export class RapportsModule {}
