import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsEnum, IsLatitude, IsLongitude, IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { sansSecret } from '../auth/auth.service.js';
import { Roles, UtilisateurCourant, type UtilisateurConnecte } from '../common/decorators.js';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

class MajProfilDto {
  @IsOptional() @IsString() nom?: string;
  @IsOptional() @IsString() telephone?: string;
  @IsOptional() @IsString() commune?: string;
  /** Personnage : peau-coiffure-accessoire-haut, un chiffre chacun */
  @IsOptional() @Matches(/^\d-\d-\d-\d$/) avatar?: string;
  /** Jeton Expo (ExponentPushToken[...]) pour recevoir les alertes */
  @IsOptional() @IsString() pushToken?: string;
  @IsOptional() @IsLatitude() latitude?: number;
  @IsOptional() @IsLongitude() longitude?: number;
}

class ChangerRoleDto {
  @IsEnum(Role) role: Role;
  /** Organisation de l'agent. Obligatoire pour PARTENAIRE ; null pour la retirer. */
  @IsOptional() @IsUUID() organisationId?: string | null;
}

@ApiTags('utilisateurs')
@ApiBearerAuth()
@Controller('utilisateurs')
export class UtilisateursController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('moi')
  async moi(@UtilisateurCourant() u: UtilisateurConnecte) {
    const user = await this.prisma.user.findUnique({
      where: { id: u.id },
      include: {
        organisation: { select: { id: true, nom: true, type: true } },
        badges: { include: { badge: true }, orderBy: { obtenuLe: 'desc' } },
      },
    });
    if (!user) throw new NotFoundException();
    const { badges, ...reste } = user;
    return { ...sansSecret(reste), badges };
  }

  @Patch('moi')
  async majProfil(@UtilisateurCourant() u: UtilisateurConnecte, @Body() dto: MajProfilDto) {
    return sansSecret(await this.prisma.user.update({ where: { id: u.id }, data: dto }));
  }

  /** Un administrateur nomme un secouriste ou une autorité. */
  @Roles(Role.ADMIN)
  @Patch(':id/role')
  async changerRole(@Param('id') id: string, @Body() dto: ChangerRoleDto) {
    if (dto.role === 'PARTENAIRE' && !dto.organisationId) {
      throw new BadRequestException("Choisissez l'organisation du partenaire");
    }
    if (
      dto.organisationId &&
      !(await this.prisma.organisation.findUnique({
        where: { id: dto.organisationId },
      }))
    ) {
      throw new BadRequestException('Organisation introuvable');
    }
    // Un citoyen ou un secouriste ne garde pas l'accès aux dossiers d'une organisation
    const organisationId = dto.role === 'CITOYEN' || dto.role === 'SECOURISTE' ? null : dto.organisationId;
    return sansSecret(
      await this.prisma.user.update({
        where: { id },
        data: { role: dto.role, organisationId },
      }),
    );
  }

  @Roles(Role.ADMIN)
  @Get()
  async lister() {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return users.map(sansSecret);
  }
}
