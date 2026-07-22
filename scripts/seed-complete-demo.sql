-- ═══════════════════════════════════════════════════════════════════════════
-- Seed completo: datos de demostración para probar rutas inteligentes
-- ═══════════════════════════════════════════════════════════════════════════
-- Crea: clientes → sedes (con coordenadas) → rutas → servicios agendados
-- ═══════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  v_cid UUID;
  v_company_id UUID;
  v_tech1_id UUID;
  v_tech2_id UUID;
  v_user_id UUID;
  v_st_id UUID;
  v_route1_id UUID;
  v_route2_id UUID;
  v_loc_id UUID;
  v_client_ids UUID[] := '{}';
  v_loc_ids UUID[] := '{}';
  v_i INT;
  v_dow INT;
  v_today DATE := CURRENT_DATE;
  v_route_loc RECORD;
  client_data RECORD;
BEGIN
  -- ─── OBTENER COMPAÑÍA Y USUARIO ────────────────────────────────────────────
  SELECT id INTO v_company_id FROM companies ORDER BY created_at ASC LIMIT 1;
  IF v_company_id IS NULL THEN
    RAISE EXCEPTION 'No hay compañías. Crea una cuenta primero.';
  END IF;

  SELECT id INTO v_user_id FROM user_profiles WHERE company_id = v_company_id AND role IN ('admin','super_admin') LIMIT 1;
  IF v_user_id IS NULL THEN
    SELECT id INTO v_user_id FROM user_profiles WHERE company_id = v_company_id LIMIT 1;
  END IF;

  -- ─── OBTENER TÉCNICOS ─────────────────────────────────────────────────────
  SELECT id INTO v_tech1_id FROM user_profiles WHERE role = 'technician' AND company_id = v_company_id ORDER BY created_at ASC LIMIT 1;
  SELECT id INTO v_tech2_id FROM user_profiles WHERE role = 'technician' AND company_id = v_company_id AND id != v_tech1_id ORDER BY created_at ASC LIMIT 1;

  IF v_tech1_id IS NULL THEN
    RAISE EXCEPTION 'No hay técnicos. Crea al menos un técnico en el módulo de Técnicos.';
  END IF;

  -- ─── OBTENER UN SERVICE_TYPE ──────────────────────────────────────────────
  SELECT id INTO v_st_id FROM service_types WHERE company_id = v_company_id LIMIT 1;
  IF v_st_id IS NULL THEN
    RAISE EXCEPTION 'No hay tipos de servicio. Ejecuta primero scripts/insert-default-service-types.sql';
  END IF;

  RAISE NOTICE '✅ Compañía: %', v_company_id;
  RAISE NOTICE '✅ Técnico 1: % | Técnico 2: %', v_tech1_id, COALESCE(v_tech2_id::TEXT, '(usaremos el mismo)');
  RAISE NOTICE '✅ Service Type: %', v_st_id;

  -- ══════════════════════════════════════════════════════════════════════════
  -- 1. CREAR 5 CLIENTES (si hay menos de 5)
  -- ══════════════════════════════════════════════════════════════════════════
  SELECT COUNT(*) INTO v_i FROM clients WHERE company_id = v_company_id;
  RAISE NOTICE 'Clientes existentes: %', v_i;

  IF v_i < 5 THEN
    -- Recopilar IDs que ya existen
    SELECT ARRAY_AGG(id) INTO v_client_ids FROM clients WHERE company_id = v_company_id;
    IF v_client_ids IS NULL THEN v_client_ids := '{}'; END IF;

    FOR client_data IN
      SELECT * FROM (VALUES
        ('Supermercado El Centro',    'commercial', 'Rancagua',     'Av. Libertador 500',        '23.456.789-0'),
        ('Farmacia San Rafael',      'commercial', 'Rancagua',     'Calle Estado 320',          '12.345.678-5'),
        ('Colegio Los Álamos',       'commercial', 'Rancagua',     'Av. San Martín 850',        '34.567.890-1'),
        ('Restaurant El Fogón',      'commercial', 'Rancagua',     'Calle Rubén 150',           '45.678.901-2'),
        ('Edificio Torres del Sol',  'residential','Rancagua',     'Av. La Compañía 1234',      '56.789.012-3')
      ) AS t(name, ctype, city, addr, rut)
      WHERE array_length(v_client_ids, 1) < 5
      LIMIT (5 - array_length(v_client_ids, 1))
    LOOP
      INSERT INTO clients (company_id, client_name, client_type, city, address, client_rut, contact_phone, is_active, created_by)
      VALUES (v_company_id, client_data.name, client_data.ctype, client_data.city, client_data.addr, client_data.rut, '+56 9 1234 5678', true, v_user_id)
      RETURNING id INTO v_cid;
      v_client_ids := array_append(v_client_ids, v_cid);
    END LOOP;
    RAISE NOTICE '✅ Creados % clientes nuevos', array_length(v_client_ids, 1);
  ELSE
    SELECT ARRAY_AGG(id) INTO v_client_ids FROM clients WHERE company_id = v_company_id LIMIT 5;
  END IF;

  RAISE NOTICE 'Total clientes disponibles: %', COALESCE(array_length(v_client_ids, 1), 0);

  -- ══════════════════════════════════════════════════════════════════════════
  -- 2. CREAR SEDES (2-3 por cliente, con coordenadas en Rancagua/Santiago)
  -- ══════════════════════════════════════════════════════════════════════════
  -- Coordenadas variadas para simular distintas ubicaciones
  v_loc_ids := '{}';

  FOREACH v_cid IN ARRAY v_client_ids LOOP
    -- Primera sede: Rancagua centro (~ -34.170, -70.744)
    INSERT INTO client_locations (client_id, location_name, address, city, region, latitude, longitude, is_active)
    VALUES (v_cid, 'Sede Principal', 'Av. Principal 123', 'Rancagua', 'O''Higgins', -34.170 + random()*0.02 - 0.01, -70.744 + random()*0.02 - 0.01, true)
    RETURNING id INTO v_loc_id;
    v_loc_ids := array_append(v_loc_ids, v_loc_id);

    -- Segunda sede: Rancagua norte (~ -34.140, -70.730)
    INSERT INTO client_locations (client_id, location_name, address, city, region, latitude, longitude, is_active)
    VALUES (v_cid, 'Sucursal Norte', 'Av. Norte 456', 'Rancagua', 'O''Higgins', -34.140 + random()*0.02 - 0.01, -70.730 + random()*0.02 - 0.01, true)
    RETURNING id INTO v_loc_id;
    v_loc_ids := array_append(v_loc_ids, v_loc_id);

    -- Tercera sede (opcional, ~50% probabilidad): Rancagua sur
    IF random() > 0.5 THEN
      INSERT INTO client_locations (client_id, location_name, address, city, region, latitude, longitude, is_active)
      VALUES (v_cid, 'Bodega Sur', 'Camino Viejo 789', 'Rancagua', 'O''Higgins', -34.200 + random()*0.02 - 0.01, -70.760 + random()*0.02 - 0.01, true)
      RETURNING id INTO v_loc_id;
      v_loc_ids := array_append(v_loc_ids, v_loc_id);
    END IF;
  END LOOP;

  RAISE NOTICE '✅ Creadas % sedes con coordenadas', COALESCE(array_length(v_loc_ids, 1), 0);

  -- ══════════════════════════════════════════════════════════════════════════
  -- 3. CREAR RUTAS
  -- ══════════════════════════════════════════════════════════════════════════
  -- Ruta 1: primeras 5 sedes (Lunes, Técnico 1, ~300 min + viaje)
  v_route1_id := gen_random_uuid();
  INSERT INTO routes (id, company_id, name, description, color, day_of_week, technician_id)
  VALUES (v_route1_id, v_company_id, 'Ruta Rancagua Centro', 'Sedes céntricas — visita lunes', '#3b82f6', 1, v_tech1_id);

  v_i := 1;
  FOR v_loc_id IN SELECT unnest(v_loc_ids) LIMIT 5 LOOP
    INSERT INTO route_locations (route_id, location_id, visit_order, estimated_service_minutes)
    VALUES (v_route1_id, v_loc_id, v_i, 45 + (v_i * 5));
    v_i := v_i + 1;
  END LOOP;
  RAISE NOTICE '✅ Ruta "Ruta Rancagua Centro" creada con % sedes (técnico 1, lunes)', v_i - 1;

  -- Ruta 2: siguientes sedes (Martes, Técnico 2)
  -- Solo crear si hay sedes sobrantes
  v_i := 0;
  FOR v_loc_id IN SELECT unnest(v_loc_ids) OFFSET 5 LOOP
    v_i := v_i + 1;
  END LOOP;

  IF v_i >= 2 THEN
    v_route2_id := gen_random_uuid();
    INSERT INTO routes (id, company_id, name, description, color, day_of_week, technician_id)
    VALUES (v_route2_id, v_company_id, 'Ruta Zona Sur', 'Sedes periféricas — visita martes', '#10b981', 2, COALESCE(v_tech2_id, v_tech1_id));

    v_i := 1;
    FOR v_loc_id IN SELECT unnest(v_loc_ids) OFFSET 5 LOOP
      INSERT INTO route_locations (route_id, location_id, visit_order, estimated_service_minutes)
      VALUES (v_route2_id, v_loc_id, v_i, 60);
      v_i := v_i + 1;
    END LOOP;
    RAISE NOTICE '✅ Ruta "Ruta Zona Sur" creada con % sedes (técnico 2, martes)', v_i - 1;
  ELSE
    RAISE NOTICE 'ℹ️ No hay suficientes sedes sobrantes para crear Ruta Zona Sur';
  END IF;

  -- ══════════════════════════════════════════════════════════════════════════
  -- 4. CREAR SERVICIOS AGENDADOS (próximos 5 días hábiles)
  -- ══════════════════════════════════════════════════════════════════════════
  v_i := 0;
  FOR v_dow IN 1..5 LOOP
    FOR v_route_loc IN
      SELECT rl.id, rl.route_id, rl.location_id, r.name AS route_name, cl.client_id
      FROM route_locations rl
      JOIN routes r ON r.id = rl.route_id
      JOIN client_locations cl ON cl.id = rl.location_id
      WHERE r.is_active = true
    LOOP
      -- Insertar servicio si no existe para esta sede en esta fecha
      INSERT INTO scheduled_services (
        company_id, client_id, location_id, service_type_id,
        technician_id, scheduled_date, scheduled_time,
        estimated_duration_minutes, status, reminder_status, route_id, created_by
      )
      SELECT
        v_company_id,
        v_route_loc.client_id,
        v_route_loc.location_id,
        v_st_id,
        CASE
          WHEN v_route_loc.route_name LIKE '%Rancagua%' THEN v_tech1_id
          ELSE COALESCE(v_tech2_id, v_tech1_id)
        END,
        v_today + v_dow,
        '09:00'::TIME + (v_i * interval '30 minutes'),
        60,
        'scheduled', 'pending',
        v_route_loc.route_id,
        v_user_id
      WHERE NOT EXISTS (
        SELECT 1 FROM scheduled_services
        WHERE location_id = v_route_loc.location_id
          AND scheduled_date = v_today + v_dow
      );
      v_i := v_i + 1;
    END LOOP;
  END LOOP;

  RAISE NOTICE '✅ Servicios agendados para los próximos 5 días';

  -- ══════════════════════════════════════════════════════════════════════════
  -- 5. CONFIGURAR CAPACIDAD (Técnico 1 = 5h para que exceda)
  -- ══════════════════════════════════════════════════════════════════════════
  UPDATE user_profiles SET max_daily_minutes = 300 WHERE id = v_tech1_id;

  IF v_tech2_id IS NOT NULL THEN
    UPDATE user_profiles SET max_daily_minutes = 420 WHERE id = v_tech2_id;
  END IF;

  RAISE NOTICE '⚙️ Técnico 1: max_daily_minutes = 300 → la Ruta Rancagua Centro EXCEDERÁ';
  RAISE NOTICE '';
  RAISE NOTICE '══════════════════════════════════════════════════════════════════';
  RAISE NOTICE '✅ SEED COMPLETADO — Todo listo para probar:';
  RAISE NOTICE '';
  RAISE NOTICE '  1. Ve a Servicios → Calendario — verás servicios agendados';
  RAISE NOTICE '  2. Ve a Servicios → Rutas — verás 2 rutas creadas';
  RAISE NOTICE '  3. Abre "Ruta Rancagua Centro" → presiona "Optimizar"';
  RAISE NOTICE '  4. Verás advertencia ámbar: capacidad excedida';
  RAISE NOTICE '  5. Presiona "Dividir ruta" → se crea "Ruta Rancagua Centro B"';
  RAISE NOTICE '  6. Los servicios se asignan automáticamente a las rutas';
  RAISE NOTICE '══════════════════════════════════════════════════════════════════';
END $$;
