-- CreateEnum
CREATE TYPE "TypeCause" AS ENUM ('CANIVEAU_BOUCHE', 'ORDURES_CANAL', 'CONSTRUCTION_BAS_FOND', 'PONT_ABIME', 'AUTRE');

-- CreateEnum
CREATE TYPE "PrioriteCause" AS ENUM ('BASSE', 'MOYENNE', 'HAUTE', 'URGENTE');

-- CreateEnum
CREATE TYPE "StatutCause" AS ENUM ('A_VERIFIER', 'VALIDE', 'TRANSMIS', 'EN_COURS', 'TRAITE', 'REJETE');

-- CreateEnum
CREATE TYPE "TypeOrganisation" AS ENUM ('MAIRIE', 'ENTREPRISE_RECYCLAGE', 'SERVICE_TECHNIQUE');

-- CreateEnum
CREATE TYPE "StatutIntervention" AS ENUM ('DEMANDEE', 'EN_COURS', 'PREUVE_ENVOYEE', 'CLOTUREE', 'REFUSEE');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'PARTENAIRE';

-- AlterEnum
ALTER TYPE "NiveauAlerte" ADD VALUE 'RISQUE';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "organisationId" TEXT;

-- AlterTable
ALTER TABLE "Alerte" ADD COLUMN     "declencheur" TEXT;

-- CreateTable
CREATE TABLE "Organisation" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" "TypeOrganisation" NOT NULL,
    "commune" TEXT,
    "telephone" TEXT,
    "email" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "estDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Organisation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cause" (
    "id" TEXT NOT NULL,
    "auteurId" TEXT NOT NULL,
    "type" "TypeCause" NOT NULL,
    "description" TEXT,
    "photoUrl" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "commune" TEXT,
    "quartier" TEXT,
    "priorite" "PrioriteCause" NOT NULL,
    "statut" "StatutCause" NOT NULL DEFAULT 'A_VERIFIER',
    "organisationId" TEXT,
    "moderateurId" TEXT,
    "modereeLe" TIMESTAMP(3),
    "motifRejet" TEXT,
    "clotureeLe" TIMESTAMP(3),
    "zoneId" TEXT,
    "analyseIa" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cause_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Intervention" (
    "id" TEXT NOT NULL,
    "causeId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "statut" "StatutIntervention" NOT NULL DEFAULT 'DEMANDEE',
    "consigne" TEXT,
    "motifRefus" TEXT,
    "preuvePhotoUrl" TEXT,
    "commentaire" TEXT,
    "plastiqueKg" DOUBLE PRECISION,
    "recetteFcfa" INTEGER,
    "demandeeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "commenceeLe" TIMESTAMP(3),
    "preuveLe" TIMESTAMP(3),
    "clotureeLe" TIMESTAMP(3),

    CONSTRAINT "Intervention_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EvenementCause" (
    "id" TEXT NOT NULL,
    "causeId" TEXT NOT NULL,
    "statut" "StatutCause" NOT NULL,
    "libelle" TEXT NOT NULL,
    "acteurId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvenementCause_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Organisation_nom_key" ON "Organisation"("nom");

-- CreateIndex
CREATE INDEX "Cause_statut_createdAt_idx" ON "Cause"("statut", "createdAt");

-- CreateIndex
CREATE INDEX "Cause_auteurId_idx" ON "Cause"("auteurId");

-- CreateIndex
CREATE INDEX "Cause_organisationId_idx" ON "Cause"("organisationId");

-- CreateIndex
CREATE INDEX "Intervention_organisationId_statut_idx" ON "Intervention"("organisationId", "statut");

-- CreateIndex
CREATE INDEX "Intervention_causeId_idx" ON "Intervention"("causeId");

-- CreateIndex
CREATE INDEX "EvenementCause_causeId_createdAt_idx" ON "EvenementCause"("causeId", "createdAt");

-- CreateIndex
CREATE INDEX "Alerte_declencheur_createdAt_idx" ON "Alerte"("declencheur", "createdAt");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cause" ADD CONSTRAINT "Cause_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cause" ADD CONSTRAINT "Cause_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cause" ADD CONSTRAINT "Cause_moderateurId_fkey" FOREIGN KEY ("moderateurId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cause" ADD CONSTRAINT "Cause_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "ZoneRisque"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Intervention" ADD CONSTRAINT "Intervention_causeId_fkey" FOREIGN KEY ("causeId") REFERENCES "Cause"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Intervention" ADD CONSTRAINT "Intervention_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "Organisation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EvenementCause" ADD CONSTRAINT "EvenementCause_causeId_fkey" FOREIGN KEY ("causeId") REFERENCES "Cause"("id") ON DELETE CASCADE ON UPDATE CASCADE;

