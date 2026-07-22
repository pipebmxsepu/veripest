-- ═══════════════════════════════════════════════════════════════════════════
-- Seed: Servicios mensuales desordenados para probar sugerencias de rutas
-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Elimina rutas existentes y desvincula servicios
-- 2. Crea servicios con frecuencia ~mensual en semanas distintas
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
  -- 1. LIMPIAR: borrar rutas y desvincular servicios
  -- ══════════════════════════════════════════════════════════════════════
  RAISE NOTICE '🗑️  Limpiando rutas existentes...';
  UPDATE scheduled_services SET route_id = NULL WHERE route_id IS NOT NULL;
  DELETE FROM route_locations;
  DELETE FROM routes;
  RAISE NOTICE '✅ Rutas eliminadas, servicios desvinculados';
  RAISE NOTICE '';

  -- ══════════════════════════════════════════════════════════════════════
  -- 2. CREAR SERVICIOS MENSUALES DESORDENADOS
  -- ══════════════════════════════════════════════════════════════════════
  -- Estrategia:
  --   - Cada cliente recibe 1-2 servicios en las próximas 8 semanas
  --   - Los servicios caen en semanas distintas (simulando frecuencia mensual)
  --   - Días de semana variados (lun, mié, jue, etc.) y horarios distintos
  --   - Técnico asignado alternado para mezclar
  --   - Todo SIN rutas — el sistema de sugerencias debe agrupar

  -- Recopilar clientes con sus sedes (primero los de la compañía)
  SELECT ARRAY_AGG(DISTINCT c.id) INTO v_client_ids
  FROM clients c
  WHERE c.company_id = v_company_id;

  IF v_client_ids IS NULL OR array_length(v_client_ids, 1) = 0 THEN
    RAISE EXCEPTION 'No hay clientes. Crea clientes primero.';
  END IF;

  RAISE NOTICE '📋 Clientes disponibles: %', array_length(v_client_ids, 1);
  RAISE NOTICE '';

  -- Para cada cliente, crear 1-2 servicios en semanas distintas
  FOR v_client IN
    SELECT id, client_name FROM clients WHERE company_id = v_company_id ORDER BY client_name
  LOOP
    -- Obtener sedes de este cliente
    FOR v_loc IN
      SELECT id, location_name, latitude, longitude
      FROM client_locations
      WHERE client_id = v_client.id AND latitude IS NOT NULL AND longitude IS NOT NULL
      ORDER BY location_name
    LOOP
      -- 1-2 servicios por sede, en semanas distintas
      -- Usar el índice del cliente para determinar semanas (desordenado)
      -- Técnico: alternar entre tech1 y tech2 según el cliente
      v_clients_used := v_clients_used + 1;

      FOR v_week_offset IN 1..2 LOOP
        -- Semanas escalonadas: cliente 1 → semana 2 y 6, cliente 2 → semana 1 y 5, etc.
        -- Cada sede en semanas distintas para simular frecuencia mensual
        v_week_offset := CASE
          WHEN (v_clients_used % 3) = 0 THEN v_week_offset * 3      -- semanas 3, 6
          WHEN (v_clients_used % 3) = 1 THEN v_week_offset * 2 - 1   -- semanas 1, 3
          ELSE v_week_offset * 2 + 1                                  -- semanas 3, 5
        END;
        IF v_week_offset > 8 THEN v_week_offset := v_week_offset - 2; END IF;

        -- Día de semana variado (0=Dom, 1=Lun, ..., 6=Sáb) — solo Lun-Vie
        v_day_offset := CASE (v_clients_used + v_week_offset) % 5
          WHEN 0 THEN 1   -- Lunes
          WHEN 1 THEN 3   -- Miércoles
          WHEN 2 THEN 4   -- Jueves
          WHEN 3 THEN 2   -- Martes
          WHEN 4 THEN 5   -- Viernes
          ELSE 1
        END;

        -- Horario variado entre 8:00 y 16:00
        v_hour := 8 + ((v_clients_used * v_week_offset) % 9);

        INSERT INTO scheduled_services (
          company_id, client_id, location_id, service_type_id,
          technician_id, scheduled_date, scheduled_time,
          estimated_duration_minutes, status, reminder_status, created_by
        ) VALUES (
          v_company_id,
          v_client.id,
          v_loc.id,
          v_st_id,
          CASE WHEN (v_clients_used % 2) = 0 THEN v_tech1_id ELSE COALESCE(v_tech2_id, v_tech1_id) END,
          v_base_date + (v_week_offset * 7) + v_day_offset,
          (LPAD(v_hour::TEXT, 2, '0') || ':' || LPAD(((v_clients_used * 17) % 60)::TEXT, 2, '0') || ':00')::TIME,
          45 + ((v_clients_used * v_week_offset) % 4) * 15,  -- 45-90 min
          'scheduled', 'pending', v_user_id
        );
        v_service_count := v_service_count + 1;
      END LOOP;
    END LOOP;
  END LOOP;

  RAISE NOTICE '📅 Creados % servicios desordenados en las próximas semanas', v_service_count;
  RAISE NOTICE '';

  -- ══════════════════════════════════════════════════════════════════════
  -- 3. CONFIGURAR CAPACIDAD DE TÉCNICOS
  -- ══════════════════════════════════════════════════════════════════════
  UPDATE user_profiles SET max_daily_minutes = 420 WHERE id = v_tech1_id AND (max_daily_minutes IS NULL OR max_daily_minutes = 0);
  IF v_tech2_id IS NOT NULL THEN
    UPDATE user_profiles SET max_daily_minutes = 420 WHERE id = v_tech2_id AND (max_daily_minutes IS NULL OR max_daily_minutes = 0);
  END IF;
  RAISE NOTICE '⚙️ Técnicos configurados con max_daily_minutes = 420 (7h)';

  -- ══════════════════════════════════════════════════════════════════════
  -- MOSTRAR DISTRIBUCIÓN
  -- ══════════════════════════════════════════════════════════════════════
  RAISE NOTICE '';
  RAISE NOTICE '══════════════════════════════════════════════════════════════════';
  RAISE NOTICE '✅ SEED COMPLETADO — % servicios creados', v_service_count;
  RAISE NOTICE '';
  RAISE NOTICE '📋 Distribución por semana y técnico:';
  FOR v_week_offset IN 1..8 LOOP
    RAISE NOTICE '  Semana +%s: %s servicios',
      v_week_offset,
      (SELECT COUNT(*) FROM scheduled_services
       WHERE scheduled_date >= v_base_date + ((v_week_offset-1)*7)
         AND scheduled_date < v_base_date + (v_week_offset*7));
  END LOOP;
  RAISE NOTICE '';
  RAISE NOTICE '▶️  Ahora ve a Servicios → Rutas para ver las sugerencias';
  RAISE NOTICE '   El sistema agrupará por (técnico, semana) y cercanía';
  RAISE NOTICE '══════════════════════════════════════════════════════════════════';
END $$;
