-- Script de diagnóstico para el sistema de soporte
-- Ejecutar en Supabase SQL Editor (PRODUCCIÓN)

-- ===================================
-- DIAGNÓSTICO COMPLETO DEL SISTEMA DE SOPORTE
-- ===================================

DO $$
BEGIN
    RAISE NOTICE '=== DIAGNÓSTICO DEL SISTEMA DE SOPORTE ===';
END $$;

-- =====================================================
-- 1. VERIFICAR ESTRUCTURA DE TABLAS
-- =====================================================

SELECT '=== VERIFICANDO ESTRUCTURA DE TABLAS ===' as info;

-- Verificar que las tablas existen
SELECT 
    'Tabla: ' || table_name || ' - Existe: ✅' as info
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('support_tickets', 'support_ticket_responses', 'support_attachments');

-- =====================================================
-- 2. CONTAR DATOS EXISTENTES
-- =====================================================

SELECT '=== CONTANDO DATOS EXISTENTES ===' as info;

-- Contar registros en cada tabla
SELECT 
    'support_tickets: ' || COUNT(*) || ' registros' as info
FROM support_tickets
UNION ALL
SELECT 
    'support_ticket_responses: ' || COUNT(*) || ' registros' as info
FROM support_ticket_responses
UNION ALL
SELECT 
    'support_attachments: ' || COUNT(*) || ' registros' as info
FROM support_attachments;

-- =====================================================
-- 3. VERIFICAR POLÍTICAS RLS
-- =====================================================

SELECT '=== VERIFICANDO POLÍTICAS RLS ===' as info;

-- Verificar que RLS está habilitado
SELECT 
    schemaname,
    tablename,
    rowsecurity,
    'RLS habilitado: ' || CASE WHEN rowsecurity THEN '✅' ELSE '❌' END as status
FROM pg_tables 
WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments');

-- =====================================================
-- 4. LISTAR POLÍTICAS EXISTENTES
-- =====================================================

SELECT '=== LISTAR POLÍTICAS EXISTENTES ===' as info;

-- Listar políticas existentes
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
WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
ORDER BY tablename, policyname;

-- =====================================================
-- 5. VERIFICAR USUARIO ACTUAL
-- =====================================================

SELECT '=== VERIFICANDO USUARIO ACTUAL ===' as info;

-- Verificar usuario actual
SELECT 
    'Usuario actual: ' || COALESCE(current_user, 'NULL') as info
UNION ALL
SELECT 
    'Rol actual: ' || COALESCE(current_role, 'NULL') as info;

-- =====================================================
-- 6. PROBAR ACCESO A DATOS
-- =====================================================

SELECT '=== PROBANDO ACCESO A DATOS ===' as info;

-- Probar consulta directa (sin RLS)
SELECT 
    'Tickets visibles sin RLS: ' || COUNT(*) as info
FROM support_tickets;

-- =====================================================
-- 7. VERIFICAR ESTRUCTURA DE COLUMNAS
-- =====================================================

SELECT '=== VERIFICANDO ESTRUCTURA DE COLUMNAS ===' as info;

-- Verificar estructura de columnas
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'support_tickets' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- =====================================================
-- 8. MOSTRAR ALGUNOS TICKETS DE EJEMPLO
-- =====================================================

SELECT '=== MOSTRAR ALGUNOS TICKETS DE EJEMPLO ===' as info;

-- Mostrar algunos tickets de ejemplo
SELECT 
    ticket_number,
    COALESCE(subject, title, 'Sin título') as subject,
    status,
    priority,
    category,
    user_name,
    created_at
FROM support_tickets 
ORDER BY created_at DESC 
LIMIT 5;

DO $$
BEGIN
    RAISE NOTICE '=== FIN DEL DIAGNÓSTICO ===';
END $$;
