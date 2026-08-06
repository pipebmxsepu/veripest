-- Horas reales del dispositivo para servicios ejecutados sin señal.
--
-- El problema: started_at y completed_at se generaban con new Date() en el
-- servidor. Un tecnico que trabaja de 09:00 a 10:30 sin cobertura y recupera
-- internet a las 14:00 quedaba registrado como si el servicio hubiera ocurrido
-- a las 14:00, con duracion cero. Como hay planes que cobran por hora
-- trabajada, eso es facturacion incorrecta.
--
-- La correccion: completed_at y started_at pasan a ser la hora del dispositivo,
-- capturada cuando el tecnico toca el boton. synced_at guarda cuando llego al
-- servidor. La diferencia entre ambas queda registrada.
--
-- Por que se guarda el desfase: el reloj del telefono lo puede cambiar el
-- usuario. Seria incoherente verificar el GPS con tanto rigor (device_inspection_gps,
-- gps_anomalies, inspection_verification_logs) y aceptar la hora sin registro.
-- Se respeta la hora del tecnico honesto, y el desfase queda auditable.

ALTER TABLE public.service_executions
  ADD COLUMN IF NOT EXISTS started_at_synced_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at_synced_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS clock_drift_seconds    INTEGER;

COMMENT ON COLUMN public.service_executions.started_at IS
  'Hora del dispositivo del tecnico al iniciar. Es la que vale para duracion y facturacion.';
COMMENT ON COLUMN public.service_executions.completed_at IS
  'Hora del dispositivo del tecnico al finalizar. Es la que vale para duracion y facturacion.';
COMMENT ON COLUMN public.service_executions.completed_at_synced_at IS
  'Hora del servidor cuando la finalizacion llego. Con conexion es casi igual a completed_at; sin conexion puede ser horas despues.';
COMMENT ON COLUMN public.service_executions.clock_drift_seconds IS
  'completed_at_synced_at - completed_at, en segundos. Positivo y grande = trabajo offline sincronizado tarde (normal). Negativo = el dispositivo dice haber terminado en el futuro (reloj adelantado, se registra anomalia).';

-- Indice para revisar servicios sincronizados con desfase alto.
CREATE INDEX IF NOT EXISTS idx_service_executions_clock_drift
  ON public.service_executions(clock_drift_seconds)
  WHERE clock_drift_seconds IS NOT NULL;
