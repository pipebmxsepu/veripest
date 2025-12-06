-- Verificar el constraint de roles en user_profiles
SELECT 
    conname as constraint_name,
    pg_get_constraintdef(oid) as constraint_definition
FROM pg_constraint
WHERE conrelid = 'user_profiles'::regclass
AND conname = 'user_profiles_role_check';

-- Ver los roles actualmente en uso
SELECT DISTINCT role 
FROM user_profiles 
ORDER BY role;

-- Ver la definición completa de la tabla
SELECT 
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'user_profiles'
ORDER BY ordinal_position;
