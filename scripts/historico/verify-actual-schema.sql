-- Verificar esquema real de las tablas del Portal Global Admin

-- 1. Ver estructura de la tabla companies
SELECT 
    'ESTRUCTURA DE COMPANIES' as info,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' 
AND table_name = 'companies'
ORDER BY ordinal_position;

-- 2. Ver estructura de la tabla plans
SELECT 
    'ESTRUCTURA DE PLANS' as info,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' 
AND table_name = 'plans'
ORDER BY ordinal_position;

-- 3. Ver estructura de la tabla invoices
SELECT 
    'ESTRUCTURA DE INVOICES' as info,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' 
AND table_name = 'invoices'
ORDER BY ordinal_position;

-- 4. Verificar si existe la tabla subscriptions
SELECT 
    'TABLA SUBSCRIPTIONS EXISTE?' as info,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name = 'subscriptions'
        ) THEN 'SÍ'
        ELSE 'NO'
    END as existe;

-- 5. Ver todas las tablas relacionadas con billing/facturación
SELECT 
    'TABLAS DE FACTURACIÓN' as info,
    table_name
FROM information_schema.tables
WHERE table_schema = 'public'
AND (
    table_name LIKE '%subscription%' 
    OR table_name LIKE '%invoice%'
    OR table_name LIKE '%billing%'
    OR table_name LIKE '%payment%'
)
ORDER BY table_name;

-- 6. Ver datos reales de companies
SELECT 
    'DATOS EN COMPANIES' as info,
    *
FROM companies
LIMIT 5;

-- 7. Ver datos reales de plans
SELECT 
    'DATOS EN PLANS' as info,
    *
FROM plans
LIMIT 5;

-- 8. Ver datos reales de invoices
SELECT 
    'DATOS EN INVOICES' as info,
    *
FROM invoices
LIMIT 5;
