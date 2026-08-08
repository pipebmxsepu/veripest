-- El constraint original de device_inspections.status solo permitia
-- 'ok', 'needs_attention', 'needs_replacement', 'removed', 'relocated'.
-- Pero varias partes del codigo ya escriben o leen otros valores que el
-- constraint rechaza:
--   - actions/service-execution.ts: skipDeviceInspection() escribe
--     status='skipped' -- usado desde el flujo de ejecucion de servicio
--     por el admin (app/dashboard/services/execute/[id]), fallaba con
--     una violacion de constraint cada vez que se omitia un dispositivo.
--   - El estado "pending" se usa como placeholder para dispositivos aun
--     no inspeccionados en varias listas.
--   - "inspected" aparece en el mapeo de badges del panel admin
--     (statusConfig) como alias historico de "ok".
-- Se amplia el constraint para aceptar el vocabulario de estados que la
-- aplicacion realmente usa, sin quitar los valores existentes.

ALTER TABLE public.device_inspections DROP CONSTRAINT device_inspections_status_check;

ALTER TABLE public.device_inspections ADD CONSTRAINT device_inspections_status_check
  CHECK (status IN ('ok', 'needs_attention', 'needs_replacement', 'removed', 'relocated', 'skipped', 'pending', 'inspected'));
