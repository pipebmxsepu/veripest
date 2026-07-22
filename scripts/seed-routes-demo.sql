-- ═══════════════════════════════════════════════════════════════════════════
-- Seed: Datos de demostración para el sistema de rutas inteligentes
-- ═══════════════════════════════════════════════════════════════════════════
-- Crea rutas de ejemplo con múltiples sedes, asigna técnicos y configura
-- capacidad diaria para probar: optimización, advertencia de capacidad, split
-- ═══════════════════════════════════════════════════════════════════════════

-- ─── 1. ASIGNAR COORDENADAS A SEDES EXISTENTES ──────────────────────────────
UPDATE client_locations SET latitude = -34.170, longitude = -70.744 WHERE city = 'Rancagua' AND (latitude IS NULL OR longitude IS NULL);
UPDATE client_locations SET latitude = -33.4489, longitude = -70.6693 WHERE city = 'Santiago' AND (latitude IS NULL OR longitude IS NULL);
UPDATE client_locations SET latitude = -33.0246, longitude = -71.5518 WHERE city IN ('Viña del Mar', 'Viña') AND (latitude IS NULL OR longitude IS NULL);
UPDATE client_locations SET latitude = -35.4264, longitude = -71.6554 WHERE city = 'Talca' AND (latitude IS NULL OR longitude IS NULL);
UPDATE client_locations SET latitude = -36.8270, longitude = -73.0503 WHERE city IN ('Concepción', 'Concepcion') AND (latitude IS NULL OR longitude IS NULL);
UPDATE client_locations SET latitude = -33.0472, longitude = -71.6127 WHERE city IN ('Valparaíso', 'Valparaiso') AND (latitude IS NULL OR longitude IS NULL);
UPDATE client_locations SET latitude = -34.170, longitude = -70.744 WHERE latitude IS NULL OR longitude IS NULL;

-- ─── 2. CONFIGURAR CAPACIDAD DIARIA DE TÉCNICOS ─────────────────────────────
UPDATE user_profiles SET max_daily_minutes = 420 WHERE role = 'technician' AND max_daily_minutes IS NULL;

-- ══════════════════════════════════════════════════════════════════════════════
-- A partir de aquí se usan UUIDs dinámicos. TODO dentro de un bloque anónimo.
-- ══════════════════════════════════════════════════════════════════════════════
DO $$
DECLARE
  v_company_id UUID;
  v_tech1_id UUID;
  v_tech2_id UUID;
  v_route1_id UUID;
  v_route2_id UUID;
  v_r RECORD;
  v_loc_id UUID;
  v_loc_ids UUID[] := '{}';
  v_idx INT;
  v_total_min INT;
BEGIN
  -- Buscar primera compañía
  SELECT id INTO v_company_id FROM companies ORDER BY created_at ASC LIMIT 1;
  IF v_company_id IS NULL THEN
    RAISE NOTICE '❌ No hay compañías. Crea una cuenta primero.';
    RETURN;
  END IF;

  -- Buscar hasta 2 técnicos de la misma compañía
  SELECT id INTO v_tech1_id FROM user_profiles WHERE role = 'technician' AND company_id = v_company_id ORDER BY created_at ASC LIMIT 1;
  SELECT id INTO v_tech2_id FROM user_profiles WHERE role = 'technician' AND company_id = v_company_id AND id != v_tech1_id ORDER BY created_at ASC LIMIT 1;

  IF v_tech1_id IS NULL THEN
    RAISE NOTICE '❌ No hay técnicos. Debes crear al menos un técnico en el módulo de Técnicos.';
    RETURN;
  END IF;

  RAISE NOTICE '✅ Compañía: %', v_company_id;
  RAISE NOTICE '✅ Técnico 1: %', v_tech1_id;
  IF v_tech2_id IS NOT NULL THEN
    RAISE NOTICE '✅ Técnico 2: %', v_tech2_id;
  END IF;
  RAISE NOTICE '';

  -- ───────────────────────────────────────────────────────────────────────────
  -- RUTA 1: "Ruta Rancagua Centro" (5 sedes, técnico 1, lunes)
  -- ───────────────────────────────────────────────────────────────────────────
  v_loc_ids := '{}';
  FOR v_r IN
    SELECT cl.id, cl.location_name FROM client_locations cl
    JOIN clients c ON c.id = cl.client_id
    WHERE c.company_id = v_company_id AND cl.city = 'Rancagua' AND cl.latitude IS NOT NULL
    ORDER BY cl.location_name LIMIT 5
  LOOP
    v_loc_ids := array_append(v_loc_ids, v_r.id);
  END LOOP;

  IF array_length(v_loc_ids, 1) >= 3 THEN
    v_route1_id := gen_random_uuid();
    INSERT INTO routes (id, company_id, name, description, color, day_of_week, technician_id)
    VALUES (v_route1_id, v_company_id, 'Ruta Rancagua Centro', 'Sedes del centro de Rancagua — visita semanal lunes', '#3b82f6', 1, v_tech1_id);

    v_idx := 1;
    FOREACH v_loc_id IN ARRAY v_loc_ids LOOP
      INSERT INTO route_locations (route_id, location_id, visit_order, estimated_service_minutes)
      VALUES (v_route1_id, v_loc_id, v_idx, 45 + (v_idx * 5));
      v_idx := v_idx + 1;
    END LOOP;
    RAISE NOTICE '✅ Ruta 1: "Ruta Rancagua Centro" — % sedes, técnico asignado, ~% min total',
      array_length(v_loc_ids, 1),
      (SELECT SUM(estimated_service_minutes) FROM route_locations WHERE route_id = v_route1_id);
  ELSE
    -- Fallback: usar cualquier sede con coordenadas
    v_loc_ids := '{}';
    FOR v_r IN
      SELECT cl.id, cl.location_name FROM client_locations cl
      JOIN clients c ON c.id = cl.client_id
      WHERE c.company_id = v_company_id AND cl.latitude IS NOT NULL
      ORDER BY cl.location_name LIMIT 5
    LOOP
      v_loc_ids := array_append(v_loc_ids, v_r.id);
    END LOOP;
    IF array_length(v_loc_ids, 1) >= 3 THEN
      v_route1_id := gen_random_uuid();
      INSERT INTO routes (id, company_id, name, description, color, day_of_week, technician_id)
      VALUES (v_route1_id, v_company_id, 'Ruta Principal', 'Sedes principales — visita semanal', '#3b82f6', 1, v_tech1_id);
      v_idx := 1;
      FOREACH v_loc_id IN ARRAY v_loc_ids LOOP
        INSERT INTO route_locations (route_id, location_id, visit_order, estimated_service_minutes)
        VALUES (v_route1_id, v_loc_id, v_idx, 60);
        v_idx := v_idx + 1;
      END LOOP;
      RAISE NOTICE '✅ Ruta 1: "Ruta Principal" — % sedes, técnico asignado', array_length(v_loc_ids, 1);
    END IF;
  END IF;

  -- ───────────────────────────────────────────────────────────────────────────
  -- RUTA 2: "Ruta Zona Sur" (resto de sedes, técnico 2, martes)
  -- ───────────────────────────────────────────────────────────────────────────
  v_loc_ids := '{}';
  FOR v_r IN
    SELECT cl.id, cl.location_name FROM client_locations cl
    JOIN clients c ON c.id = cl.client_id
    WHERE c.company_id = v_company_id AND cl.latitude IS NOT NULL
      AND cl.id NOT IN (SELECT location_id FROM route_locations WHERE is_active = true)
    ORDER BY cl.location_name LIMIT 5
  LOOP
    v_loc_ids := array_append(v_loc_ids, v_r.id);
  END LOOP;

  IF array_length(v_loc_ids, 1) >= 3 THEN
    v_route2_id := gen_random_uuid();
    INSERT INTO routes (id, company_id, name, description, color, day_of_week, technician_id)
    VALUES (v_route2_id, v_company_id, 'Ruta Zona Sur', 'Sedes restantes — visita martes', '#10b981', 2, COALESCE(v_tech2_id, v_tech1_id));

    v_idx := 1;
    FOREACH v_loc_id IN ARRAY v_loc_ids LOOP
      INSERT INTO route_locations (route_id, location_id, visit_order, estimated_service_minutes)
      VALUES (v_route2_id, v_loc_id, v_idx, 60 + (v_idx * 10));
      v_idx := v_idx + 1;
    END LOOP;
    RAISE NOTICE '✅ Ruta 2: "Ruta Zona Sur" — % sedes, técnico asignado, ~% min total',
      array_length(v_loc_ids, 1),
      (SELECT SUM(estimated_service_minutes) FROM route_locations WHERE route_id = v_route2_id);
  END IF;

  RAISE NOTICE '';

  -- ───────────────────────────────────────────────────────────────────────────
  -- AJUSTAR CAPACIDAD DEL TÉCNICO 1 para que EXCEDA y probar split
  -- ───────────────────────────────────────────────────────────────────────────
  -- La Ruta 1 tiene ~300 min de servicio + ~20 min de viaje = ~320 min
  -- Con max_daily_minutes = 300 (5h), va a exceder
  UPDATE user_profiles SET max_daily_minutes = 300 WHERE id = v_tech1_id;
  RAISE NOTICE '⚙️ Técnico 1: max_daily_minutes = 300 (5h) — la ruta excederá este límite';

  -- Técnico 2: 420 (7h) normal
  IF v_tech2_id IS NOT NULL THEN
    UPDATE user_profiles SET max_daily_minutes = 420 WHERE id = v_tech2_id;
    RAISE NOTICE '⚙️ Técnico 2: max_daily_minutes = 420 (7h) — capacidad normal';
  END IF;

  RAISE NOTICE '';
  RAISE NOTICE '═══════════════════════════════════════════════════════════════';
  RAISE NOTICE '✅ SEED COMPLETADO';
  RAISE NOTICE '';
  RAISE NOTICE '📋 Para probar la funcionalidad:';
  RAISE NOTICE '  1. Ve a Servicios → Calendario y crea servicios para las sedes';
  RAISE NOTICE '     de las rutas (asigna el técnico correspondiente)';
  RAISE NOTICE '  2. Ve a Servicios → Rutas para ver las rutas creadas';
  RAISE NOTICE '  3. Abre "Ruta Rancagua Centro" → presiona "Optimizar"';
  RAISE NOTICE '  4. Verás advertencia ámbar de capacidad excedida';
  RAISE NOTICE '  5. Presiona "Dividir ruta" → se creará "Ruta Rancagua Centro B"';
  RAISE NOTICE '     con las sedes que exceden la jornada';
  RAISE NOTICE '  6. En el mapa podrás ver las sedes con marcadores numerados';
  RAISE NOTICE '     en el orden optimizado de visita';
  RAISE NOTICE '═══════════════════════════════════════════════════════════════';
END $$;
