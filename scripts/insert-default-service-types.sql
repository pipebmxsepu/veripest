-- =====================================================
-- INSERTAR TIPOS DE SERVICIOS POR DEFECTO
-- =====================================================
-- Este script inserta tipos de servicios comunes para control de plagas
-- Debe ejecutarse después de crear el sistema operativo completo

-- Nota: Reemplaza 'YOUR_COMPANY_ID' con el ID real de tu empresa
-- Puedes obtenerlo ejecutando: SELECT id FROM companies WHERE name = 'TU_EMPRESA';

-- DESRATIZACIÓN
INSERT INTO service_types (company_id, name, category, description, estimated_duration_minutes, requires_certification, is_active)
VALUES
    ((SELECT id FROM companies LIMIT 1), 'Control de Roedores - Residencial', 'desratizacion', 'Servicio de control y eliminación de roedores en propiedades residenciales', 90, true, true),
    ((SELECT id FROM companies LIMIT 1), 'Control de Roedores - Comercial', 'desratizacion', 'Servicio de control y eliminación de roedores en establecimientos comerciales', 120, true, true),
    ((SELECT id FROM companies LIMIT 1), 'Control de Roedores - Industrial', 'desratizacion', 'Servicio de control y eliminación de roedores en instalaciones industriales', 180, true, true),
    ((SELECT id FROM companies LIMIT 1), 'Monitoreo de Roedores', 'desratizacion', 'Inspección y monitoreo preventivo de actividad de roedores', 60, false, true);

-- DESINSECTACIÓN
INSERT INTO service_types (company_id, name, category, description, estimated_duration_minutes, requires_certification, is_active)
VALUES
    ((SELECT id FROM companies LIMIT 1), 'Control de Cucarachas', 'desinsectacion', 'Eliminación y control de cucarachas mediante tratamiento químico', 90, true, true),
    ((SELECT id FROM companies LIMIT 1), 'Control de Hormigas', 'desinsectacion', 'Tratamiento para eliminación de colonias de hormigas', 60, true, true),
    ((SELECT id FROM companies LIMIT 1), 'Control de Moscas', 'desinsectacion', 'Control de moscas mediante trampas y tratamiento químico', 90, true, true),
    ((SELECT id FROM companies LIMIT 1), 'Control de Chinches', 'desinsectacion', 'Tratamiento especializado para eliminación de chinches de cama', 120, true, true),
    ((SELECT id FROM companies LIMIT 1), 'Control de Pulgas y Garrapatas', 'desinsectacion', 'Tratamiento para eliminación de pulgas y garrapatas', 90, true, true),
    ((SELECT id FROM companies LIMIT 1), 'Fumigación General', 'desinsectacion', 'Fumigación general para control de insectos rastreros y voladores', 120, true, true);

-- CONTROL DE AVES
INSERT INTO service_types (company_id, name, category, description, estimated_duration_minutes, requires_certification, is_active)
VALUES
    ((SELECT id FROM companies LIMIT 1), 'Control de Palomas', 'control_aves', 'Instalación de sistemas anti-palomas y control de población', 180, false, true),
    ((SELECT id FROM companies LIMIT 1), 'Limpieza de Guano', 'control_aves', 'Limpieza y desinfección de áreas afectadas por guano de aves', 120, true, true);

-- HIGIENIZADO
INSERT INTO service_types (company_id, name, category, description, estimated_duration_minutes, requires_certification, is_active)
VALUES
    ((SELECT id FROM companies LIMIT 1), 'Higienización de Superficies', 'higienizado', 'Limpieza y desinfección profunda de superficies', 90, false, true),
    ((SELECT id FROM companies LIMIT 1), 'Higienización de Baños', 'higienizado', 'Limpieza y desinfección especializada de baños', 60, false, true),
    ((SELECT id FROM companies LIMIT 1), 'Higienización de Cocinas', 'higienizado', 'Limpieza y desinfección de áreas de preparación de alimentos', 120, false, true);

-- SANITIZACIÓN
INSERT INTO service_types (company_id, name, category, description, estimated_duration_minutes, requires_certification, is_active)
VALUES
    ((SELECT id FROM companies LIMIT 1), 'Sanitización COVID-19', 'sanitizacion', 'Sanitización completa contra virus y bacterias', 90, true, true),
    ((SELECT id FROM companies LIMIT 1), 'Sanitización de Ambientes', 'sanitizacion', 'Sanitización general de espacios cerrados', 120, true, true),
    ((SELECT id FROM companies LIMIT 1), 'Desinfección de Vehículos', 'sanitizacion', 'Sanitización interior de vehículos', 45, false, true);

-- EXCLUSIÓN DE PLAGAS
INSERT INTO service_types (company_id, name, category, description, estimated_duration_minutes, requires_certification, is_active)
VALUES
    ((SELECT id FROM companies LIMIT 1), 'Sellado de Accesos', 'exclusion_plagas', 'Sellado de grietas y puntos de entrada de plagas', 120, false, true),
    ((SELECT id FROM companies LIMIT 1), 'Instalación de Barreras Físicas', 'exclusion_plagas', 'Instalación de mallas y barreras para prevenir ingreso de plagas', 180, false, true),
    ((SELECT id FROM companies LIMIT 1), 'Inspección de Puntos de Entrada', 'exclusion_plagas', 'Evaluación e identificación de puntos vulnerables', 60, false, true);

-- Mensaje de confirmación
DO $$
DECLARE
    service_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO service_count FROM service_types;
    RAISE NOTICE 'Se han insertado tipos de servicios. Total de servicios en la base de datos: %', service_count;
END $$;
