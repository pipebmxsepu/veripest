-- Primero, verificar si existe una empresa, si no, crear una por defecto
DO $$
DECLARE
  v_company_id UUID;
BEGIN
  -- Intentar obtener la primera empresa
  SELECT id INTO v_company_id FROM companies LIMIT 1;
  
  -- Si no existe ninguna empresa, crear una por defecto
  IF v_company_id IS NULL THEN
    INSERT INTO companies (
      company_name,
      company_rut,
      legal_name,
      address,
      city,
      region,
      phone,
      email,
      is_active
    ) VALUES (
      'VeriPest',
      '12345678-9',
      'VeriPest Control de Plagas SpA',
      'Av. Principal 123',
      'Santiago',
      'Región Metropolitana',
      '+56912345678',
      'contacto@veripest.cl',
      true
    )
    RETURNING id INTO v_company_id;
    
    RAISE NOTICE 'Empresa creada con ID: %', v_company_id;
  ELSE
    RAISE NOTICE 'Usando empresa existente con ID: %', v_company_id;
  END IF;
  
  -- Eliminar tipos de servicios existentes para evitar duplicados
  DELETE FROM service_types WHERE company_id = v_company_id;
  
  -- Fixed column names from service_name/service_category to name/category
  -- Insertar tipos de servicios
  INSERT INTO service_types (company_id, name, category, description, is_active) VALUES
  -- Desratización
  (v_company_id, 'Desratización Interior', 'desratizacion', 'Control de roedores en áreas interiores', true),
  (v_company_id, 'Desratización Exterior', 'desratizacion', 'Control de roedores en áreas exteriores y perimetrales', true),
  (v_company_id, 'Desratización Integral', 'desratizacion', 'Control de roedores completo interior y exterior', true),
  
  -- Desinsectación
  (v_company_id, 'Desinsectación Rastreras', 'desinsectacion', 'Control de insectos rastreros (cucarachas, hormigas, etc.)', true),
  (v_company_id, 'Desinsectación Voladoras', 'desinsectacion', 'Control de insectos voladores (moscas, mosquitos, etc.)', true),
  (v_company_id, 'Desinsectación Integral', 'desinsectacion', 'Control completo de insectos rastreros y voladores', true),
  (v_company_id, 'Control de Chinches', 'desinsectacion', 'Tratamiento especializado para chinches de cama', true),
  (v_company_id, 'Control de Termitas', 'desinsectacion', 'Tratamiento especializado para termitas', true),
  
  -- Control de Aves
  (v_company_id, 'Control de Aves', 'control_aves', 'Instalación de sistemas anti-aves', true),
  (v_company_id, 'Mantenimiento Anti-Aves', 'control_aves', 'Mantenimiento de sistemas anti-aves existentes', true),
  
  -- Higienizado
  (v_company_id, 'Higienizado de Superficies', 'higienizado', 'Limpieza y desinfección de superficies', true),
  (v_company_id, 'Higienizado de Áreas Críticas', 'higienizado', 'Limpieza profunda de áreas de alto riesgo', true),
  (v_company_id, 'Higienizado de Ductos', 'higienizado', 'Limpieza de sistemas de ventilación y ductos', true),
  
  -- Sanitización
  (v_company_id, 'Sanitización Ambiental', 'sanitizacion', 'Sanitización completa de ambientes', true),
  (v_company_id, 'Sanitización COVID-19', 'sanitizacion', 'Protocolo especial de sanitización contra virus', true),
  (v_company_id, 'Termonebulización', 'sanitizacion', 'Sanitización mediante termonebulización', true),
  
  -- Exclusión de Plagas
  (v_company_id, 'Sellado de Accesos', 'exclusion_plagas', 'Sellado de puntos de entrada de plagas', true),
  (v_company_id, 'Instalación de Barreras', 'exclusion_plagas', 'Instalación de barreras físicas contra plagas', true),
  (v_company_id, 'Inspección y Diagnóstico', 'exclusion_plagas', 'Evaluación de vulnerabilidades y puntos críticos', true),
  
  -- Servicios Especiales
  (v_company_id, 'Monitoreo Continuo', 'desinsectacion', 'Servicio de monitoreo permanente de plagas', true),
  (v_company_id, 'Servicio de Emergencia', 'desinsectacion', 'Atención urgente para infestaciones críticas', true),
  (v_company_id, 'Capacitación en MIP', 'desinsectacion', 'Capacitación en Manejo Integrado de Plagas', true);
  
  RAISE NOTICE 'Se insertaron % tipos de servicios', (SELECT COUNT(*) FROM service_types WHERE company_id = v_company_id);
END $$;
