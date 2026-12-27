-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CITOYEN', 'SECOURISTE', 'AUTORITE', 'ADMIN');

-- CreateEnum
CREATE TYPE "NiveauInondation" AS ENUM ('FAIBLE', 'MODERE', 'ELEVE');

-- CreateEnum
CREATE TYPE "StatutSignalement" AS ENUM ('EN_ATTENTE', 'CONFIRME', 'REJETE', 'RESOLU');

-- CreateEnum
CREATE TYPE "NiveauRisque" AS ENUM ('FAIBLE', 'MODERE', 'ELEVE', 'TRES_ELEVE');

-- CreateEnum
CREATE TYPE "NiveauAlerte" AS ENUM ('INFO', 'VIGILANCE', 'DANGER');

-- CreateEnum
CREATE TYPE "TypeAlerte" AS ENUM ('PREVENTION', 'INONDATION', 'SECOURS');

-- CreateEnum
CREATE TYPE "StatutAlerte" AS ENUM ('BROUILLON', 'PUBLIEE', 'ARCHIVEE');

-- CreateEnum
CREATE TYPE "OrigineAlerte" AS ENUM ('MANUELLE', 'AUTOMATIQUE');

-- CreateEnum
CREATE TYPE "StatutSecours" AS ENUM ('EN_ATTENTE', 'PRISE_EN_CHARGE', 'TERMINEE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "MomentConseil" AS ENUM ('AVANT', 'PENDANT', 'APRES');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT,
    "motDePasse" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'CITOYEN',
    "commune" TEXT,
    "points" INTEGER NOT NULL DEFAULT 0,
    "pushToken" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Signalement" (
    "id" TEXT NOT NULL,
    "auteurId" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "commune" TEXT,
    "niveau" "NiveauInondation" NOT NULL,
    "description" TEXT NOT NULL,
    "photoUrl" TEXT,
    "statut" "StatutSignalement" NOT NULL DEFAULT 'EN_ATTENTE',
    "analyseIa" JSONB,
    "verificateurId" TEXT,
    "verifieLe" TIMESTAMP(3),
    "zoneId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Signalement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Confirmation" (
    "id" TEXT NOT NULL,
    "signalementId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Confirmation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ZoneRisque" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "commune" TEXT NOT NULL,
    "geometrie" JSONB NOT NULL,
    "niveau" "NiveauRisque" NOT NULL DEFAULT 'FAIBLE',
    "score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL,
    "estDemo" BOOLEAN NOT NULL DEFAULT true,
    "majLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ZoneRisque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alerte" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "texteVocal" TEXT,
    "niveau" "NiveauAlerte" NOT NULL,
    "type" "TypeAlerte" NOT NULL DEFAULT 'INONDATION',
    "statut" "StatutAlerte" NOT NULL DEFAULT 'BROUILLON',
    "origine" "OrigineAlerte" NOT NULL DEFAULT 'MANUELLE',
    "zoneId" TEXT,
    "commune" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "rayonKm" DOUBLE PRECISION,
    "auteurId" TEXT,
    "publieeLe" TIMESTAMP(3),
    "expireLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Alerte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DemandeSecours" (
    "id" TEXT NOT NULL,
    "demandeurId" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "nbPersonnes" INTEGER NOT NULL DEFAULT 1,
    "description" TEXT,
    "telephone" TEXT,
    "statut" "StatutSecours" NOT NULL DEFAULT 'EN_ATTENTE',
    "secouristeId" TEXT,
    "priseEnChargeLe" TIMESTAMP(3),
    "termineeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DemandeSecours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ObservationMeteo" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'SODEXAM',
    "stationCode" TEXT NOT NULL,
    "stationNom" TEXT,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "pluieMm" DOUBLE PRECISION,
    "periodeH" INTEGER NOT NULL DEFAULT 1,
    "niveauEauCm" DOUBLE PRECISION,
    "observeLe" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ObservationMeteo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conseil" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "moment" "MomentConseil" NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Conseil_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Badge" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icone" TEXT,

    CONSTRAINT "Badge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BadgeUtilisateur" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "badgeId" TEXT NOT NULL,
    "periode" TEXT NOT NULL DEFAULT '',
    "obtenuLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BadgeUtilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Signalement_createdAt_idx" ON "Signalement"("createdAt");

-- CreateIndex
CREATE INDEX "Signalement_statut_idx" ON "Signalement"("statut");

-- CreateIndex
CREATE UNIQUE INDEX "Confirmation_signalementId_userId_key" ON "Confirmation"("signalementId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "ZoneRisque_code_key" ON "ZoneRisque"("code");

-- CreateIndex
CREATE INDEX "Alerte_statut_publieeLe_idx" ON "Alerte"("statut", "publieeLe");

-- CreateIndex
CREATE INDEX "DemandeSecours_statut_idx" ON "DemandeSecours"("statut");

-- CreateIndex
CREATE INDEX "ObservationMeteo_observeLe_idx" ON "ObservationMeteo"("observeLe");

-- CreateIndex
CREATE UNIQUE INDEX "ObservationMeteo_source_stationCode_observeLe_key" ON "ObservationMeteo"("source", "stationCode", "observeLe");

-- CreateIndex
CREATE UNIQUE INDEX "Badge_code_key" ON "Badge"("code");

-- CreateIndex
CREATE UNIQUE INDEX "BadgeUtilisateur_userId_badgeId_periode_key" ON "BadgeUtilisateur"("userId", "badgeId", "periode");

-- AddForeignKey
ALTER TABLE "Signalement" ADD CONSTRAINT "Signalement_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Signalement" ADD CONSTRAINT "Signalement_verificateurId_fkey" FOREIGN KEY ("verificateurId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Signalement" ADD CONSTRAINT "Signalement_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "ZoneRisque"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Confirmation" ADD CONSTRAINT "Confirmation_signalementId_fkey" FOREIGN KEY ("signalementId") REFERENCES "Signalement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Confirmation" ADD CONSTRAINT "Confirmation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alerte" ADD CONSTRAINT "Alerte_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "ZoneRisque"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alerte" ADD CONSTRAINT "Alerte_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandeSecours" ADD CONSTRAINT "DemandeSecours_demandeurId_fkey" FOREIGN KEY ("demandeurId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandeSecours" ADD CONSTRAINT "DemandeSecours_secouristeId_fkey" FOREIGN KEY ("secouristeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BadgeUtilisateur" ADD CONSTRAINT "BadgeUtilisateur_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BadgeUtilisateur" ADD CONSTRAINT "BadgeUtilisateur_badgeId_fkey" FOREIGN KEY ("badgeId") REFERENCES "Badge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

