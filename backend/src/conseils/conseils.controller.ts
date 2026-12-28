import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsEnum, IsIn, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { Public, UtilisateurCourant, type UtilisateurConnecte } from '../common/decorators.js';
import { MomentConseil } from '../generated/prisma/enums.js';
import { IaClient } from '../integrations/ia.client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { estUnDanger, parleDesAlertes, repondre } from './reponses.js';

class ConseilsPersoDto {
  @IsString() @MaxLength(500) situation: string;
  @IsOptional() @IsString() commune?: string;
  @IsOptional() @IsString() niveauRisque?: string;
}

class MessageDto {
  @IsIn(['user', 'assistant']) role: 'user' | 'assistant';
  @IsString() @MaxLength(2000) content: string;
}

class ChatDto {
  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => MessageDto) messages: MessageDto[];
}

@ApiTags('conseils')
@Controller()
export class ConseilsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ia: IaClient,
  ) {}

  /** Conseils de référence (avant / pendant / après une inondation). */
  @Public()
  @Get('conseils')
  lister(@Query('moment') moment?: MomentConseil) {
    return this.prisma.conseil.findMany({
      where: { moment: moment && moment in MomentConseil ? moment : undefined },
      orderBy: [{ moment: 'asc' }, { ordre: 'asc' }],
    });
  }

  /** Conseils adaptés à la situation décrite (IA Ollama), avec repli sur les conseils de référence. */
  @ApiBearerAuth()
  @Post('conseils/personnalises')
  async personnalises(@Body() dto: ConseilsPersoDto) {
    const ia = await this.ia.conseils(dto);
    if (ia) return ia;
    const base = await this.prisma.conseil.findMany({ where: { moment: 'PENDANT' }, orderBy: { ordre: 'asc' } });
    return { conseils: base.map((c) => `${c.titre} : ${c.contenu}`), source: 'reference' };
  }

  /** Assistant : le danger reçoit toujours une réponse écrite à l'avance, le reste passe par l'IA si elle est branchée. */
  @ApiBearerAuth()
  @Post('ia/chat')
  async chat(@UtilisateurCourant() u: UtilisateurConnecte, @Body() dto: ChatDto) {
    const question = dto.messages.findLast((m) => m.role === 'user')?.content ?? '';
    if (estUnDanger(question)) return { reponse: repondre(question), source: 'reference', urgence: true };

    const alertes = await this.alertesEnCours(u.id);
    const ia = await this.ia.discuter(dto, alertes);
    if (ia) return ia;
    return { reponse: parleDesAlertes(question) ? alertes : repondre(question), source: 'reference' };
  }

  private async alertesEnCours(userId: string) {
    const [moi, alertes] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { commune: true } }),
      this.prisma.alerte.findMany({
        where: { statut: 'PUBLIEE', OR: [{ expireLe: null }, { expireLe: { gt: new Date() } }] },
        orderBy: { publieeLe: 'desc' },
        take: 5,
        select: { titre: true, message: true, commune: true },
      }),
    ]);
    const commune = moi?.commune ? `Vous êtes à ${moi.commune}. ` : '';
    if (!alertes.length) return `${commune}Aucune alerte FlowManage n'est en cours. Restez attentif si la pluie commence.`;
    return `${commune}Alertes en cours : ${alertes.map((a) => `${a.titre}${a.commune ? ` (${a.commune})` : ''} : ${a.message}`).join(' ')}`;
  }
}
