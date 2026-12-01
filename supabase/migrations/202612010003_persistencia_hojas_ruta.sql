-- Persistencia de Hojas de Ruta operativas por cooperativa y grupo de buses.
-- Migración aditiva e idempotente (no altera ni elimina datos existentes).

BEGIN;

CREATE TABLE IF NOT EXISTS public."HojaRuta" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "cooperativaId" TEXT NOT NULL,
  "grupoBusId" TEXT NOT NULL,
  "grupoNombre" TEXT NOT NULL,
  "fechaInicio" TEXT NOT NULL,
  "diasProgramados" INTEGER NOT NULL DEFAULT 5,
  "estado" TEXT NOT NULL DEFAULT 'BORRADOR'
    CHECK ("estado" IN ('BORRADOR', 'APROBADA', 'PUBLICADA')),
  "programacionJson" JSONB NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT "HojaRuta_cooperativaId_fkey"
    FOREIGN KEY ("cooperativaId") REFERENCES public."Cooperativa"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "HojaRuta_grupoBusId_fkey"
    FOREIGN KEY ("grupoBusId") REFERENCES public."GrupoBus"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "HojaRuta_coop_updated_idx"
  ON public."HojaRuta" ("cooperativaId", "updatedAt" DESC);

CREATE INDEX IF NOT EXISTS "HojaRuta_coop_grupo_fecha_idx"
  ON public."HojaRuta" ("cooperativaId", "grupoBusId", "fechaInicio");

ALTER TABLE public."HojaRuta" ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public."HojaRuta" TO authenticated;

DROP POLICY IF EXISTS "hoja_ruta_gestion_cooperativa" ON public."HojaRuta";
CREATE POLICY "hoja_ruta_gestion_cooperativa"
  ON public."HojaRuta"
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public."Usuario" AS u
      WHERE u."id" = auth.uid()::text
        AND u."activo" = true
        AND (
          u."rol" = 'admin'
          OR (u."rol" = 'cooperativa' AND u."cooperativaId" = "HojaRuta"."cooperativaId")
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public."Usuario" AS u
      WHERE u."id" = auth.uid()::text
        AND u."activo" = true
        AND (
          u."rol" = 'admin'
          OR (u."rol" = 'cooperativa' AND u."cooperativaId" = "HojaRuta"."cooperativaId")
        )
    )
  );

COMMIT;
