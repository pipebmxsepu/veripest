-- total_days era integer, pero createPermissionRequest (actions/permissions.ts)
-- inserta 0.5 para permisos de medio dia ("half_day"). Eso hacia fallar
-- SIEMPRE la insercion con "invalid input syntax for type integer: 0.5",
-- bloqueando por completo la solicitud de medio dia para cualquier tecnico.
ALTER TABLE public.permission_requests
  ALTER COLUMN total_days TYPE numeric(4,1) USING total_days::numeric(4,1);
