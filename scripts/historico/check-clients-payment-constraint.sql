-- Verificar el constraint de payment_method en la tabla clients

-- 1. Ver el constraint exacto
SELECT 
    'CONSTRAINT DEFINITION' as info,
    conname as constraint_name,
    pg_get_constraintdef(oid) as constraint_definition
FROM pg_constraint
WHERE conrelid = 'clients'::regclass
AND conname LIKE '%payment%';

-- 2. Ver la estructura de la columna payment_method
SELECT 
    'COLUMN INFO' as info,
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'clients'
AND column_name LIKE '%payment%';

-- 3. Ver todos los constraints de la tabla clients
SELECT 
    'ALL CONSTRAINTS' as info,
    conname as constraint_name,
    pg_get_constraintdef(oid) as constraint_definition
FROM pg_constraint
WHERE conrelid = 'clients'::regclass;
