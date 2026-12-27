import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PrioriteCause, StatutCause, StatutIntervention, TypeCause, TypeOrganisation } from '../generated/prisma/enums.js';

export class CreerCauseDto {
  @IsEnum(TypeCause) type: TypeCause;
  @IsLatitude() latitude: number;
  @IsLongitude() longitude: number;
  /** Obligatoire : URL renvoyée par POST /causes/photo */
  @IsUrl({ require_tld: false }, { message: 'Une photo est nécessaire pour signaler un point noir' })
  photoUrl: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  /** Si absente, la commune est déduite de la position */
  @IsOptional() @IsString() @MaxLength(80) commune?: string;
  @IsOptional() @IsString() @MaxLength(80) quartier?: string;
}

export class FiltreCausesDto {
  @IsOptional() @IsEnum(TypeCause) type?: TypeCause;
  @IsOptional() @IsEnum(StatutCause) statut?: StatutCause;
  @IsOptional() @IsEnum(PrioriteCause) priorite?: PrioriteCause;
  @IsOptional() @IsString() commune?: string;
  @IsOptional() @Type(() => Number) @IsLatitude() lat?: number;
  @IsOptional() @Type(() => Number) @IsLongitude() lng?: number;
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(100)
  rayonKm?: number;
}

export class ModererCauseDto {
  @IsIn(['VALIDE', 'REJETE']) decision: 'VALIDE' | 'REJETE';
  @IsOptional() @IsEnum(PrioriteCause) priorite?: PrioriteCause;
  /** Obligatoire en cas de rejet : envoyé au citoyen */
  @IsOptional() @IsString() @MinLength(3) @MaxLength(300) motif?: string;
}

export class TransmettreCauseDto {
  @IsUUID() organisationId: string;
  @IsOptional() @IsString() @MaxLength(500) consigne?: string;
}

export class MotifDto {
  @IsString()
  @MinLength(3, { message: 'Expliquez en quelques mots' })
  @MaxLength(300)
  motif: string;
}

export class PreuveDto {
  /** Photo après traitement (POST /causes/photo) et/ou commentaire : au moins l'un des deux */
  @IsOptional() @IsUrl({ require_tld: false }) photoUrl?: string;
  @IsOptional() @IsString() @MinLength(3) @MaxLength(1000) commentaire?: string;
  /** Plastique collecté, en kilogrammes */
  @IsOptional() @IsNumber() @Min(0) @Max(100_000) plastiqueKg?: number;
  /** Montant de la revente aux recycleurs, en FCFA */
  @IsOptional() @IsInt() @Min(0) @Max(1_000_000_000) recetteFcfa?: number;
}

export class FiltreInterventionsDto {
  @IsOptional() @IsEnum(StatutIntervention) statut?: StatutIntervention;
}

export class CreerOrganisationDto {
  @IsString() @MinLength(2) @MaxLength(120) nom: string;
  @IsEnum(TypeOrganisation) type: TypeOrganisation;
  @IsOptional() @IsString() @MaxLength(80) commune?: string;
  @IsOptional() @IsString() @MaxLength(20) telephone?: string;
  @IsOptional() @IsEmail() email?: string;
}

export class MajOrganisationDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) nom?: string;
  @IsOptional() @IsEnum(TypeOrganisation) type?: TypeOrganisation;
  @IsOptional() @IsString() @MaxLength(80) commune?: string;
  @IsOptional() @IsString() @MaxLength(20) telephone?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsBoolean() actif?: boolean;
}
