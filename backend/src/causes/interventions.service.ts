import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { UtilisateurConnecte } from '../common/decorators.js';
import type { StatutIntervention } from '../generated/prisma/enums.js';
import { NotificationsService } from '../integrations/notifications.service.js';
import { StockageService } from '../integrations/stockage.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CAUSE_PUBLIQUE, CausesService } from './causes.service.js';
import type { PreuveDto } from './dto.js';
import { LIBELLES_TYPE } from './regles-causes.js';

const AVEC_CAUSE = {
  cause: { select: CAUSE_PUBLIQUE },
  organisation: { select: { id: true, nom: true, type: true } },
} as const;

/** Côté partenaire : recevoir la demande, intervenir, prouver. */
@Injectable()
export class InterventionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly causes: CausesService,
    private readonly stockage: StockageService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Interventions de mon organisation (jamais celles des autres). */
  async miennes(u: UtilisateurConnecte, statut?: StatutIntervention) {
    const organisationId = await this.causes.organisationDe(u.id);
    if (!organisationId) return [];
    return this.prisma.intervention.findMany({
      where: { organisationId, statut },
      include: AVEC_CAUSE,
      orderBy: { demandeeLe: 'desc' },
      take: 200,
    });
  }

  async commencer(id: string, u: UtilisateurConnecte) {
    const i = await this.exigerMienne(id, u);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.intervention.updateMany({
        where: { id, statut: 'DEMANDEE' },
        data: { statut: 'EN_COURS', commenceeLe: new Date() },
      });
      if (!count) throw new ConflictException('Cette intervention a déjà commencé ou est terminée');
      await this.causes.avancer(tx, i.causeId, 'TRANSMIS', 'EN_COURS', {
        acteurId: u.id,
        libelle: `Intervention en cours (${i.organisation.nom})`,
      });
    });
    await this.causes.prevenirAuteur(
      i.cause,
      'Une équipe intervient',
      `${LIBELLES_TYPE[i.cause.type]} : ${i.organisation.nom} s'en occupe.`,
    );
    return this.lire(id);
  }

  async refuser(id: string, motif: string, u: UtilisateurConnecte) {
    const i = await this.exigerMienne(id, u);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.intervention.updateMany({
        where: { id, statut: { in: ['DEMANDEE', 'EN_COURS'] } },
        data: { statut: 'REFUSEE', motifRefus: motif },
      });
      if (!count) throw new ConflictException('Cette intervention ne peut plus être refusée');
      await this.causes.avancer(tx, i.causeId, i.cause.statut, 'VALIDE', {
        acteurId: u.id,
        libelle: 'En attente d’une nouvelle affectation',
        data: { organisationId: null },
      });
    });
    await this.prevenirAutorites(i.causeId, 'Intervention refusée : à réaffecter', `${i.organisation.nom} : ${motif}`);
    return this.lire(id);
  }

  /** Preuve de traitement : photo et/ou commentaire, plus le plastique collecté. */
  async prouver(id: string, dto: PreuveDto, u: UtilisateurConnecte) {
    if (!dto.photoUrl && !dto.commentaire) throw new BadRequestException('Ajoutez une photo ou un commentaire');
    if (dto.photoUrl) this.stockage.exigerPhotoInterne(dto.photoUrl);
    const i = await this.exigerMienne(id, u);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.intervention.updateMany({
        where: { id, statut: 'EN_COURS' },
        data: {
          statut: 'PREUVE_ENVOYEE',
          preuveLe: new Date(),
          preuvePhotoUrl: dto.photoUrl ?? null,
          commentaire: dto.commentaire ?? null,
          plastiqueKg: dto.plastiqueKg ?? null,
          recetteFcfa: dto.recetteFcfa ?? null,
        },
      });
      if (!count) throw new ConflictException("Démarrez l'intervention avant d'envoyer la preuve");
      await tx.evenementCause.create({
        data: {
          causeId: i.causeId,
          statut: 'EN_COURS',
          libelle: 'Preuve de traitement envoyée',
          acteurId: u.id,
        },
      });
    });
    await this.prevenirAutorites(
      i.causeId,
      'Preuve reçue : dossier à clôturer',
      `${LIBELLES_TYPE[i.cause.type]} (${i.organisation.nom})`,
    );
    return this.lire(id);
  }

  /** L'autorité juge la preuve insuffisante : l'intervention repart en cours. */
  async renvoyer(id: string, motif: string, u: UtilisateurConnecte) {
    const i = await this.exiger(id);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.intervention.updateMany({
        where: { id, statut: 'PREUVE_ENVOYEE' },
        data: { statut: 'EN_COURS', consigne: motif },
      });
      if (!count) throw new ConflictException('Aucune preuve en attente pour cette intervention');
      await tx.evenementCause.create({
        data: {
          causeId: i.causeId,
          statut: 'EN_COURS',
          libelle: 'Complément demandé au partenaire',
          acteurId: u.id,
        },
      });
    });
    await this.notifications.envoyerA(
      { organisationId: i.organisationId },
      {
        titre: 'Complément demandé',
        corps: motif,
        donnees: {
          type: 'intervention',
          interventionId: id,
          causeId: i.causeId,
        },
      },
    );
    return this.lire(id);
  }

  private async exigerMienne(id: string, u: UtilisateurConnecte) {
    const i = await this.exiger(id);
    if ((await this.causes.organisationDe(u.id)) !== i.organisationId) throw new NotFoundException('Intervention introuvable');
    return i;
  }

  private async exiger(id: string) {
    const i = await this.prisma.intervention.findUnique({
      where: { id },
      include: {
        organisation: true,
        cause: {
          select: { id: true, auteurId: true, type: true, statut: true },
        },
      },
    });
    if (!i) throw new NotFoundException('Intervention introuvable');
    return i;
  }

  private lire(id: string) {
    return this.prisma.intervention.findUniqueOrThrow({
      where: { id },
      include: AVEC_CAUSE,
    });
  }

  private prevenirAutorites(causeId: string, titre: string, corps: string) {
    return this.notifications.envoyerA(
      { role: { in: ['AUTORITE', 'ADMIN'] } },
      { titre, corps, donnees: { type: 'cause_a_verifier', causeId } },
    );
  }
}
