-- =====================================================
-- CREAR ADMIN PARA LA EMPRESA ACTIVA
-- Este script asocia tu usuario actual con la empresa
-- =====================================================

DO $$
DECLARE
    v_company_id UUID;
    v_user_id UUID;
    v_existing_profile UUID;
BEGIN
    -- Obtener la primera empresa activa
    SELECT id INTO v_company_id
    FROM companies
    WHERE status = 'active'
    ORDER BY created_at DESC
    LIMIT 1;
    
    IF v_company_id IS NULL THEN
        RAISE EXCEPTION 'No hay empresas activas';
    END IF;
    
    -- Obtener tu usuario actual de Supabase Auth
    v_user_id := auth.uid();
    
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No estás autenticado. Inicia sesión primero.';
    END IF;
    
    -- Verificar si ya existe un perfil para este usuario
    SELECT id INTO v_existing_profile
    FROM user_profiles
    WHERE id = v_user_id;
    
    IF v_existing_profile IS NOT NULL THEN
        -- Ya existe, actualizar
        UPDATE user_profiles
        SET 
            company_id = v_company_id,
            role = 'admin',
            is_active = true,
            updated_at = NOW()
        WHERE id = v_user_id;
        
        RAISE NOTICE '✅ Perfil actualizado como admin de la empresa';
    ELSE
        -- No existe, crear
        INSERT INTO user_profiles (
            id,
            company_id,
            full_name,
            role,
            is_active
        ) VALUES (
            v_user_id,
            v_company_id,
            'Admin Usuario',
            'admin',
            true
        );
        
        RAISE NOTICE '✅ Perfil de admin creado para la empresa';
    END IF;
    
    -- Mostrar resumen
    RAISE NOTICE '
========================================
✅ ADMIN CONFIGURADO
========================================
Usuario ID: %
Empresa ID: %
Rol: admin
Estado: activo
========================================
', v_user_id, v_company_id;
    
END $$;

-- Verificar que se creó correctamente
SELECT 
    up.id,
    up.full_name,
    up.role,
    c.name as company_name
FROM user_profiles up
JOIN companies c ON c.id = up.company_id
WHERE up.id = auth.uid();
