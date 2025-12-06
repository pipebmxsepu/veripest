-- =====================================================
-- CREAR ADMIN MANUALMENTE
-- Usa este si el script anterior no funciona
-- =====================================================

DO $$
DECLARE
    v_company_id UUID;
    v_auth_user_id UUID;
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
    
    -- Obtener el primer usuario de auth.users
    SELECT id INTO v_auth_user_id
    FROM auth.users
    ORDER BY created_at DESC
    LIMIT 1;
    
    IF v_auth_user_id IS NULL THEN
        RAISE EXCEPTION 'No hay usuarios en auth.users';
    END IF;
    
    -- Verificar si ya existe perfil
    IF EXISTS (SELECT 1 FROM user_profiles WHERE id = v_auth_user_id) THEN
        -- Actualizar
        UPDATE user_profiles
        SET 
            company_id = v_company_id,
            role = 'admin',
            is_active = true,
            updated_at = NOW()
        WHERE id = v_auth_user_id;
        
        RAISE NOTICE '✅ Perfil actualizado';
    ELSE
        -- Crear
        INSERT INTO user_profiles (
            id,
            company_id,
            full_name,
            role,
            is_active
        ) VALUES (
            v_auth_user_id,
            v_company_id,
            'Administrador Sistema',
            'admin',
            true
        );
        
        RAISE NOTICE '✅ Perfil de admin creado';
    END IF;
    
    RAISE NOTICE '
========================================
Usuario Auth ID: %
Empresa ID: %
Rol: admin
========================================
', v_auth_user_id, v_company_id;
    
END $$;

-- Verificar
SELECT 
    up.id,
    up.full_name,
    up.role,
    up.is_active,
    c.name as company_name
FROM user_profiles up
JOIN companies c ON c.id = up.company_id
WHERE up.role = 'admin';
