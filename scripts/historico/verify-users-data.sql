-- Script para verificar los datos de usuarios después de crear la estructura

-- 1. Verificar conteo de registros en tablas principales
SELECT 'auth.users' as table_name, COUNT(*) as total_records FROM auth.users
UNION ALL
SELECT 'user_profiles' as table_name, COUNT(*) as total_records FROM user_profiles
UNION ALL  
SELECT 'companies' as table_name, COUNT(*) as total_records FROM companies;

-- 2. Verificar usuarios con sus perfiles y empresas
SELECT 
    u.email,
    up.full_name,
    up.phone,
    up.role,
    up.is_active,
    c.name as company_name,
    c.status as company_status,
    u.last_sign_in_at,
    u.email_confirmed_at,
    up.created_at as profile_created
FROM auth.users u
LEFT JOIN user_profiles up ON u.id = up.id  
LEFT JOIN companies c ON up.company_id = c.id
ORDER BY up.created_at DESC;

-- 3. Estadísticas por rol
SELECT 
    up.role,
    COUNT(*) as total,
    COUNT(CASE WHEN up.is_active = true THEN 1 END) as active,
    COUNT(CASE WHEN up.is_active = false THEN 1 END) as inactive,
    COUNT(CASE WHEN u.last_sign_in_at > NOW() - INTERVAL '30 days' THEN 1 END) as active_last_30_days,
    COUNT(CASE WHEN u.email_confirmed_at IS NULL THEN 1 END) as unconfirmed
FROM user_profiles up
LEFT JOIN auth.users u ON up.id = u.id
GROUP BY up.role
ORDER BY up.role;

-- 4. Verificar usuarios sin perfil (deberían ser 0)
SELECT 
    u.id,
    u.email,
    u.created_at,
    'NO_PROFILE' as issue
FROM auth.users u
LEFT JOIN user_profiles up ON u.id = up.id
WHERE up.id IS NULL;

-- 5. Verificar perfiles sin usuario (deberían ser 0)
SELECT 
    up.id,
    up.full_name,
    up.role,
    'NO_USER' as issue
FROM user_profiles up
LEFT JOIN auth.users u ON up.id = u.id
WHERE u.id IS NULL;

-- 6. Verificar que existe al menos un global_admin
SELECT 
    COUNT(*) as global_admin_count,
    CASE 
        WHEN COUNT(*) = 0 THEN 'ERROR: No global admin found'
        WHEN COUNT(*) = 1 THEN 'OK: One global admin found'
        ELSE 'WARNING: Multiple global admins found'
    END as status
FROM user_profiles
WHERE role = 'global_admin' AND is_active = true;
