-- Endurecimiento de política RLS en public."Usuario":
-- Impide que una cuenta operativa (cooperativa, chofer, oficinista, admin)
-- pueda degradarse a rol = 'usuario' y cooperativaId = NULL desde el cliente.
BEGIN;

DROP POLICY IF EXISTS "usuario_actualizar_perfil" ON public."Usuario";
CREATE POLICY "usuario_actualizar_perfil" ON public."Usuario"
  FOR UPDATE TO authenticated
  USING (
    (id = auth.uid()::text AND public.usuario_rol_actual() = 'usuario')
    OR public.usuario_rol_actual() = 'admin'
  )
  WITH CHECK (
    (id = auth.uid()::text AND rol = 'usuario' AND "cooperativaId" IS NULL)
    OR public.usuario_rol_actual() = 'admin'
  );

COMMIT;
