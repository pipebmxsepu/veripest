-- Verificar que el perfil se creó correctamente
SELECT 
    'user_profiles' as tabla,
    id,
    full_name,
    role,
    company_id,
    is_active,
    created_at
FROM user_profiles
WHERE id = '2ce47b2c-9434-41ee-bb7e-e01733ab8862';

-- Verificar políticas RLS en user_profiles
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'user_profiles'
ORDER BY policyname;

-- Verificar si RLS está habilitado
SELECT 
    schemaname,
    tablename,
    rowsecurity
FROM pg_tables
WHERE tablename = 'user_profiles';
