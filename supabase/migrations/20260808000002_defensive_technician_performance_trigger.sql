-- Segunda capa de defensa para el mismo trigger que
-- 20260808000001_fix_technician_performance_trigger_rls.sql arreglo (RLS).
-- finalizeService (actions/certificates.ts) ya copia started_at/completed_at
-- reales al marcar un servicio completado, pero cualquier otro camino de
-- codigo que ponga scheduled_services.status = 'completed' sin poblar esas
-- columnas volveria a romper la transaccion completa (DATE_TRUNC de NULL
-- revienta el NOT NULL de technician_performance.period_start). Se usa
-- COALESCE a NOW() para que el trigger nunca tumbe la actualizacion, aunque
-- el calculo de duracion/puntualidad quede menos preciso en ese caso.
CREATE OR REPLACE FUNCTION public.update_technician_performance_metrics()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public
AS $function$
DECLARE
  service_duration INTEGER;
  current_period_start DATE;
  current_period_end DATE;
  completed_ts TIMESTAMPTZ;
  started_ts TIMESTAMPTZ;
BEGIN
  -- Solo actualizar cuando un servicio se completa
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN

    completed_ts := COALESCE(NEW.completed_at, NOW());
    started_ts := COALESCE(NEW.started_at, completed_ts);

    -- Calcular duración del servicio en minutos
    service_duration := EXTRACT(EPOCH FROM (completed_ts - started_ts)) / 60;

    -- Determinar el período actual (mes actual)
    current_period_start := DATE_TRUNC('month', completed_ts::DATE);
    current_period_end := (DATE_TRUNC('month', completed_ts::DATE) + INTERVAL '1 month - 1 day')::DATE;

    -- Insertar o actualizar métricas del técnico
    INSERT INTO technician_performance (
      technician_id,
      total_services_completed,
      services_on_time,
      services_delayed,
      average_service_duration,
      period_start,
      period_end
    ) VALUES (
      NEW.technician_id,
      1,
      CASE WHEN completed_ts <= NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      CASE WHEN completed_ts > NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      service_duration,
      current_period_start,
      current_period_end
    )
    ON CONFLICT (technician_id, period_start, period_end)
    DO UPDATE SET
      total_services_completed = technician_performance.total_services_completed + 1,
      services_on_time = technician_performance.services_on_time +
        CASE WHEN completed_ts <= NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      services_delayed = technician_performance.services_delayed +
        CASE WHEN completed_ts > NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      average_service_duration = (
        (technician_performance.average_service_duration * technician_performance.total_services_completed + service_duration) /
        (technician_performance.total_services_completed + 1)
      ),
      updated_at = NOW();

  END IF;

  RETURN NEW;
END;
$function$;
