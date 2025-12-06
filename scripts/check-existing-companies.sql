-- Ver todas las empresas activas
SELECT 
    id,
    name,
    rut,
    status,
    created_at
FROM companies
WHERE status = 'active'
ORDER BY created_at DESC;

-- Ver usuarios de cada empresa
SELECT 
    up.id,
    up.full_name,
    up.role,
    c.name as company_name
FROM user_profiles up
JOIN companies c ON c.id = up.company_id
WHERE c.status = 'active'
ORDER BY c.name, up.role;
