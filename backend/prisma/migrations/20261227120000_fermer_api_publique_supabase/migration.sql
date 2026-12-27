-- Supabase publie automatiquement le schéma « public » par une API web.
-- FlowManage passe seulement par son propre serveur : sans règle d'accès, ces tables (dont User) sont
-- fermées à cette API. Sans effet sur l'API NestJS, qui se connecte avec le rôle propriétaire des tables.
-- À refaire pour chaque nouvelle table : ALTER TABLE "MaTable" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Alerte" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Badge" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BadgeUtilisateur" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Cause" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Confirmation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Conseil" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DemandeSecours" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EvenementCause" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Intervention" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ObservationMeteo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Organisation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Signalement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ZoneRisque" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
