-- Crear perfil inicial para el usuario global admin
-- Este script vincula tu usuario existente con el rol de global_admin

-- Insertar perfil para el usuario global admin
INSERT INTO user_profiles (
    id,
    full_name,
    role,
    company_id,
    is_active
) VALUES (
    '2ce47b2c-9434-41ee-bb7e-e01733ab8862', -- Tu ID de usuario existente
    'Sebastian Jiménez', -- Tu nombre completo
    'global_admin', -- Rol de administrador global
    NULL, -- No pertenece a ninguna empresa específica
    true -- Usuario activo
) ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role,
    is_active = EXCLUDED.is_active,
    updated_at = NOW();

-- Verificar que se creó correctamente
SELECT 
    up.id,
    up.full_name,
    up.role,
    up.company_id,
    up.is_active,
    u.email,
    u.created_at as user_created_at,
    up.created_at as profile_created_at
FROM user_profiles up
JOIN auth.users u ON up.id = u.id
WHERE up.role = 'global_admin';

-- Mostrar estadísticas de usuarios por rol
SELECT 
    role,
    COUNT(*) as total,
    COUNT(CASE WHEN is_active = true THEN 1 END) as active,
    COUNT(CASE WHEN is_active = false THEN 1 END) as inactive
FROM user_profiles
GROUP BY role
ORDER BY role;
