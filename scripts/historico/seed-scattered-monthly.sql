-- ═══════════════════════════════════════════════════════════════════════════
-- Seed: Servicios mensuales desordenados para probar sugerencias de rutas
-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Elimina TODO: rutas, route_locations y scheduled_services
-- 2. Crea ~12 servicios en las próximas 8 semanas
-- 3. Sin rutas pre-creadas — el sistema de sugerencias debe agruparlas
-- ═══════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  v_company_id UUID;
  v_user_id UUID;
  v_tech1_id UUID;
  v_tech2_id UUID;
  v_st_id UUID;
  v_client RECORD;
  v_loc RECORD;
  v_base_date DATE := CURRENT_DATE;
  v_week_offset INT;
  v_day_offset INT;
  v_hour INT;
  v_service_count INT := 0;
  v_clients_used INT := 0;
  v_client_ids UUID[] := '{}';
BEGIN
  -- ─── OBTENER COMPAÑÍA ──────────────────────────────────────────────────
  SELECT id INTO v_company_id FROM companies ORDER BY created_at ASC LIMIT 1;
  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'No hay compañías. Crea una cuenta primero.';
  END IF;

  SELECT id INTO v_user_id FROM user_profiles WHERE company_id = v_company_id AND role IN ('admin','super_admin') LIMIT 1;
  IF v_user_id IS NULL THEN
    SELECT id INTO v_user_id FROM user_profiles WHERE company_id = v_company_id LIMIT 1;
  END IF;

  -- ─── OBTENER TÉCNICOS ──────────────────────────────────────────────────
  SELECT id INTO v_tech1_id FROM user_profiles WHERE role = 'technician' AND company_id = v_company_id ORDER BY created_at ASC LIMIT 1;
  SELECT id INTO v_tech2_id FROM user_profiles WHERE role = 'technician' AND company_id = v_company_id AND id != v_tech1_id ORDER BY created_at ASC LIMIT 1;

  IF v_tech1_id IS NULL THEN
    RAISE EXCEPTION 'No hay técnicos. Crea al menos un técnico en el módulo de Técnicos.';
  END IF;

  -- ─── OBTENER UN SERVICE_TYPE ───────────────────────────────────────────
  SELECT id INTO v_st_id FROM service_types WHERE company_id = v_company_id LIMIT 1;
  IF v_st_id IS NULL THEN
    RAISE EXCEPTION 'No hay tipos de servicio. Ejecuta primero scripts/insert-default-service-types.sql';
  END IF;

  RAISE NOTICE '✅ Compañía: %', v_company_id;
  RAISE NOTICE '✅ Técnico 1: % | Técnico 2: %', v_tech1_id, COALESCE(v_tech2_id::TEXT, '(usaremos el mismo)');
  RAISE NOTICE '✅ Service Type: %', v_st_id;
  RAISE NOTICE '';

  -- ══════════════════════════════════════════════════════════════════════
  -- 1. LIMPIAR TODO
  -- ══════════════════════════════════════════════════════════════════════
  RAISE NOTICE '🗑️  Limpiando datos existentes...';
  DELETE FROM scheduled_services WHERE company_id = v_company_id;
  DELETE FROM route_locations;
  DELETE FROM routes;
  RAISE NOTICE '✅ Rutas y servicios eliminados por completo';
  RAISE NOTICE '';

  -- ══════════════════════════════════════════════════════════════════════
  -- 2. CREAR ~12 SERVICIOS EN 2-3 CLUSTERS POR SEMANA
  -- ══════════════════════════════════════════════════════════════════════
  -- Estrategia:
  --   - 2 técnicos, servicios alternados
  --   - Cada técnico tiene ~6 servicios en las próximas 8 semanas
  --   - Caen en semanas distintas (simula frecuencia mensual)
  --   - Días variados (lun, mié, jue, mar, vie)
  --   - Horarios distintos
  --   - Sin rutas — el sistema de sugerencias debe agrupar

  SELECT ARRAY_AGG(DISTINCT c.id) INTO v_client_ids
  FROM clients c WHERE c.company_id = v_company_id;

  IF v_client_ids IS NULL OR array_length(v_client_ids, 1) = 0 THEN
    RAISE EXCEPTION 'No hay clientes. Crea clientes primero.';
  END IF;

  RAISE NOTICE '📋 Clientes disponibles: %', array_length(v_client_ids, 1);

  -- Para cada cliente, crear 1 servicio en semanas distintas
  FOR v_client IN
    SELECT id, client_name FROM clients WHERE company_id = v_company_id ORDER BY client_name
  LOOP
    FOR v_loc IN
      SELECT id, location_name
      FROM client_locations
      WHERE client_id = v_client.id AND latitude IS NOT NULL AND longitude IS NOT NULL
      ORDER BY location_name
      LIMIT 1  -- solo 1 sede por cliente
    LOOP
      v_clients_used := v_clients_used + 1;

      -- Semana: escalonada según el índice del cliente
      v_week_offset := CASE (v_clients_used % 4)
        WHEN 0 THEN 1   -- próxima semana
        WHEN 1 THEN 2   -- en 2 semanas
        WHEN 2 THEN 4   -- en 4 semanas (~1 mes)
        WHEN 3 THEN 6   -- en 6 semanas
        ELSE 1
      END;

      -- Día de semana variado (1=Lun ... 5=Vie)
      v_day_offset := CASE (v_clients_used + v_week_offset) % 5
        WHEN 0 THEN 1   -- Lunes
        WHEN 1 THEN 3   -- Miércoles
        WHEN 2 THEN 5   -- Viernes
        WHEN 3 THEN 2   -- Martes
        WHEN 4 THEN 4   -- Jueves
        ELSE 1
      END;

      -- Horario variado
      v_hour := 9 + (v_clients_used % 7);

      INSERT INTO scheduled_services (
        company_id, client_id, location_id, service_type_id,
        technician_id, scheduled_date, scheduled_time,
        estimated_duration_minutes, status, reminder_status,
        is_date_locked, created_by,
        time_window_start, time_window_end
      ) VALUES (
        v_company_id,
        v_client.id,
        v_loc.id,
        v_st_id,
        CASE WHEN (v_clients_used % 2) = 0 THEN v_tech1_id ELSE COALESCE(v_tech2_id, v_tech1_id) END,
        v_base_date + (v_week_offset * 7) + v_day_offset,
        (LPAD(v_hour::TEXT, 2, '0') || ':' || LPAD((v_clients_used * 13 % 60)::TEXT, 2, '0') || ':00')::TIME,
        60 + ((v_clients_used * 7) % 3) * 15,  -- 60-90 min
        'scheduled', 'pending',
        v_clients_used <= 2,  -- primeros 2 servicios con fecha fija
        v_user_id,
        CASE WHEN v_clients_used % 3 = 0 THEN '09:00:00'::TIME ELSE NULL END,  -- ventana mañana
        CASE WHEN v_clients_used % 3 = 0 THEN '12:00:00'::TIME ELSE NULL END
      );
      v_service_count := v_service_count + 1;
    END LOOP;
  END LOOP;

  RAISE NOTICE '📅 Creados % servicios', v_service_count;
  RAISE NOTICE '';

  -- ══════════════════════════════════════════════════════════════════════
  -- 3. CONFIGURAR CAPACIDAD DE TÉCNICOS (7h = 420 min)
  -- ══════════════════════════════════════════════════════════════════════
  UPDATE user_profiles SET max_daily_minutes = 420 WHERE id = v_tech1_id;
  IF v_tech2_id IS NOT NULL THEN
    UPDATE user_profiles SET max_daily_minutes = 420 WHERE id = v_tech2_id;
  END IF;

  -- ══════════════════════════════════════════════════════════════════════
  -- MOSTRAR DISTRIBUCIÓN
  -- ══════════════════════════════════════════════════════════════════════
  RAISE NOTICE '══════════════════════════════════════════════════════════════════';
  RAISE NOTICE '✅ SEED COMPLETADO — % servicios', v_service_count;
  RAISE NOTICE '';
  RAISE NOTICE '📋 Distribución:';
  FOR v_week_offset IN 1..8 LOOP
    RAISE NOTICE '  Semana +%s: %s servicios',
      v_week_offset,
      (SELECT COUNT(*) FROM scheduled_services
       WHERE scheduled_date >= v_base_date + ((v_week_offset-1)*7)
         AND scheduled_date < v_base_date + (v_week_offset*7));
  END LOOP;
  RAISE NOTICE '';
  RAISE NOTICE '▶️  Ahora ve a Servicios → Rutas para ver las sugerencias';
  RAISE NOTICE '══════════════════════════════════════════════════════════════════';
END $$;
