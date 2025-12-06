-- Script para insertar tipos de servicios estándar para todas las empresas
-- Este script inserta los mismos tipos de servicios para cada company existente

DO $$
DECLARE
    company_record RECORD;
BEGIN
    -- Updated to use correct column names: 'name' instead of 'business_name' and status = 'active'
    -- Iterar sobre todas las empresas activas
    FOR company_record IN SELECT id, name FROM companies WHERE status = 'active'
    LOOP
        RAISE NOTICE 'Insertando tipos de servicios para empresa: % (ID: %)', company_record.name, company_record.id;
        
        -- Insertar tipos de servicios para esta empresa
        INSERT INTO service_types (company_id, name, category, description, estimated_duration_minutes, requires_certification, is_active)
        VALUES
            -- DESRATIZACIÓN
            (company_record.id, 'Control de Roedores Básico', 'desratizacion', 'Servicio básico de control y eliminación de roedores', 60, true, true),
            (company_record.id, 'Control de Roedores Avanzado', 'desratizacion', 'Servicio avanzado con monitoreo continuo', 90, true, true),
            (company_record.id, 'Instalación de Trampas', 'desratizacion', 'Instalación de estaciones de cebo y trampas', 45, false, true),
            (company_record.id, 'Monitoreo de Roedores', 'desratizacion', 'Inspección y monitoreo de actividad de roedores', 30, false, true),
            
            -- DESINSECTACIÓN
            (company_record.id, 'Control de Cucarachas', 'desinsectacion', 'Eliminación y control de cucarachas', 60, true, true),
            (company_record.id, 'Control de Hormigas', 'desinsectacion', 'Tratamiento para eliminación de hormigas', 45, false, true),
            (company_record.id, 'Control de Moscas', 'desinsectacion', 'Control y eliminación de moscas', 60, true, true),
            (company_record.id, 'Control de Pulgas y Garrapatas', 'desinsectacion', 'Tratamiento para pulgas y garrapatas', 75, true, true),
            (company_record.id, 'Control de Chinches', 'desinsectacion', 'Eliminación de chinches de cama', 120, true, true),
            (company_record.id, 'Fumigación General', 'desinsectacion', 'Fumigación completa de instalaciones', 90, true, true),
            
            -- CONTROL DE AVES
            (company_record.id, 'Control de Palomas', 'control_aves', 'Instalación de sistemas anti-palomas', 120, false, true),
            (company_record.id, 'Instalación de Redes', 'control_aves', 'Instalación de redes de protección', 180, false, true),
            (company_record.id, 'Instalación de Púas', 'control_aves', 'Instalación de sistemas de púas anti-aves', 90, false, true),
            
            -- HIGIENIZADO
            (company_record.id, 'Higienización de Superficies', 'higienizado', 'Limpieza y desinfección de superficies', 60, false, true),
            (company_record.id, 'Higienización de Áreas Comunes', 'higienizado', 'Limpieza profunda de áreas comunes', 90, false, true),
            (company_record.id, 'Higienización de Cocinas', 'higienizado', 'Limpieza especializada de cocinas industriales', 120, false, true),
            
            -- SANITIZACIÓN
            (company_record.id, 'Sanitización Básica', 'sanitizacion', 'Sanitización estándar de instalaciones', 60, true, true),
            (company_record.id, 'Sanitización Profunda', 'sanitizacion', 'Sanitización completa con productos especializados', 120, true, true),
            (company_record.id, 'Desinfección COVID-19', 'sanitizacion', 'Protocolo de desinfección contra virus', 90, true, true),
            
            -- EXCLUSIÓN DE PLAGAS
            (company_record.id, 'Sellado de Accesos', 'exclusion_plagas', 'Sellado de grietas y puntos de entrada', 90, false, true),
            (company_record.id, 'Instalación de Barreras', 'exclusion_plagas', 'Instalación de barreras físicas', 120, false, true),
            
            -- OTROS
            (company_record.id, 'Inspección General', 'otros', 'Inspección completa de instalaciones', 45, false, true)
        ON CONFLICT (company_id, name) DO NOTHING;
        
    END LOOP;
    
    RAISE NOTICE 'Tipos de servicios insertados exitosamente para todas las empresas';
END $$;

-- Updated verification query to use 'name' column
-- Verificar los resultados
SELECT 
    c.name as empresa,
    COUNT(st.id) as total_service_types
FROM companies c
LEFT JOIN service_types st ON st.company_id = c.id
WHERE c.status = 'active'
GROUP BY c.id, c.name
ORDER BY c.name;
