import { ConflictException, Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreerOrganisationDto, MajOrganisationDto } from './dto.js';

function traduire(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === 'P2002') throw new ConflictException('Une organisation porte déjà ce nom');
    if (e.code === 'P2025') throw new NotFoundException('Organisation introuvable');
  }
  throw e;
}

/** Partenaires : mairies, entreprises de recyclage, services techniques. */
@ApiTags('organisations')
@ApiBearerAuth()
@Controller('organisations')
export class OrganisationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles('AUTORITE', 'ADMIN')
  @Get()
  lister() {
    return this.prisma.organisation.findMany({
      orderBy: [{ actif: 'desc' }, { nom: 'asc' }],
      include: { _count: { select: { agents: true, interventions: true } } },
    });
  }

  @Roles('ADMIN')
  @Post()
  creer(@Body() dto: CreerOrganisationDto) {
    return this.prisma.organisation.create({ data: { ...dto } }).catch(traduire);
  }

  @Roles('ADMIN')
  @Patch(':id')
  modifier(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MajOrganisationDto) {
    return this.prisma.organisation.update({ where: { id }, data: { ...dto } }).catch(traduire);
  }
}
