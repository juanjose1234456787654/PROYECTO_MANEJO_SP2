-- Sincroniza todos los registros existentes de public."GrupoBus" hacia public."GrupoFrecuencia"
-- para evitar violaciones de clave foránea (23503) al asignar frecuencias a grupos semilla (gb-1, gb-2, gb-3).
-- Migración idempotente y no destructiva.

BEGIN;

INSERT INTO public."GrupoFrecuencia" ("id", "nombre", "descripcion")
SELECT gb."id", gb."nombre", gb."descripcion"
FROM public."GrupoBus" AS gb
ON CONFLICT ("id") DO UPDATE
SET
  "nombre" = EXCLUDED."nombre",
  "descripcion" = COALESCE(EXCLUDED."descripcion", public."GrupoFrecuencia"."descripcion");

COMMIT;
