-- Verificar qué usuarios existen en la empresa activa
SELECT 
    up.id,
    up.full_name,
    up.role,
    up.is_active,
    c.name as company_name,
    c.status as company_status
FROM user_profiles up
JOIN companies c ON c.id = up.company_id
WHERE c.status = 'active'
ORDER BY up.role, up.full_name;

-- Si no hay resultados, mostrar el problema
SELECT 
    CASE 
        WHEN COUNT(*) = 0 THEN '⚠️ No hay usuarios en empresas activas'
        ELSE '✅ Usuarios encontrados: ' || COUNT(*)::text
    END as resultado
FROM user_profiles up
JOIN companies c ON c.id = up.company_id
WHERE c.status = 'active';
