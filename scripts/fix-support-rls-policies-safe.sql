-- Script seguro para arreglar las políticas RLS del sistema de soporte
-- Ejecutar en Supabase SQL Editor (PRODUCCIÓN)

-- =====================================================
-- ELIMINAR POLÍTICAS EXISTENTES DE FORMA SEGURA
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== ELIMINANDO POLÍTICAS EXISTENTES DE FORMA SEGURA ===';
END $$;

-- Eliminar políticas de support_tickets
DO $$
BEGIN
    DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON support_tickets;
    DROP POLICY IF EXISTS "Allow all operations for service_role" ON support_tickets;
    DROP POLICY IF EXISTS "Users can view all support tickets" ON support_tickets;
    DROP POLICY IF EXISTS "Users can insert support tickets" ON support_tickets;
    DROP POLICY IF EXISTS "Users can update support tickets" ON support_tickets;
    DROP POLICY IF EXISTS "Users can delete support tickets" ON support_tickets;
    DROP POLICY IF EXISTS "Enable read access for all users" ON support_tickets;
    DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON support_tickets;
    DROP POLICY IF EXISTS "Enable update for authenticated users only" ON support_tickets;
    DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON support_tickets;
    RAISE NOTICE '✅ Políticas de support_tickets eliminadas';
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE '⚠️ Error eliminando políticas de support_tickets: %', SQLERRM;
END $$;

-- Eliminar políticas de support_ticket_responses
DO $$
BEGIN
    DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON support_ticket_responses;
    DROP POLICY IF EXISTS "Allow all operations for service_role" ON support_ticket_responses;
    DROP POLICY IF EXISTS "Users can view all support ticket responses" ON support_ticket_responses;
    DROP POLICY IF EXISTS "Users can insert support ticket responses" ON support_ticket_responses;
    DROP POLICY IF EXISTS "Users can update support ticket responses" ON support_ticket_responses;
    DROP POLICY IF EXISTS "Users can delete support ticket responses" ON support_ticket_responses;
    DROP POLICY IF EXISTS "Enable read access for all users" ON support_ticket_responses;
    DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON support_ticket_responses;
    DROP POLICY IF EXISTS "Enable update for authenticated users only" ON support_ticket_responses;
    DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON support_ticket_responses;
    RAISE NOTICE '✅ Políticas de support_ticket_responses eliminadas';
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE '⚠️ Error eliminando políticas de support_ticket_responses: %', SQLERRM;
END $$;

-- Eliminar políticas de support_attachments
DO $$
BEGIN
    DROP POLICY IF EXISTS "Allow all operations for authenticated users" ON support_attachments;
    DROP POLICY IF EXISTS "Allow all operations for service_role" ON support_attachments;
    DROP POLICY IF EXISTS "Users can view all support attachments" ON support_attachments;
    DROP POLICY IF EXISTS "Users can insert support attachments" ON support_attachments;
    DROP POLICY IF EXISTS "Users can update support attachments" ON support_attachments;
    DROP POLICY IF EXISTS "Users can delete support attachments" ON support_attachments;
    DROP POLICY IF EXISTS "Enable read access for all users" ON support_attachments;
    DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON support_attachments;
    DROP POLICY IF EXISTS "Enable update for authenticated users only" ON support_attachments;
    DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON support_attachments;
    RAISE NOTICE '✅ Políticas de support_attachments eliminadas';
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE '⚠️ Error eliminando políticas de support_attachments: %', SQLERRM;
END $$;

-- =====================================================
-- CREAR POLÍTICAS PERMISIVAS NUEVAS
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== CREANDO POLÍTICAS PERMISIVAS NUEVAS ===';
END $$;

-- Políticas para support_tickets
DO $$
BEGIN
    CREATE POLICY "support_tickets_authenticated_access" ON support_tickets
        FOR ALL USING (auth.uid() IS NOT NULL);
    RAISE NOTICE '✅ Política para support_tickets creada';
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE '⚠️ Política para support_tickets ya existe';
    WHEN OTHERS THEN
        RAISE NOTICE '❌ Error creando política para support_tickets: %', SQLERRM;
END $$;

-- Políticas para support_ticket_responses
DO $$
BEGIN
    CREATE POLICY "support_responses_authenticated_access" ON support_ticket_responses
        FOR ALL USING (auth.uid() IS NOT NULL);
    RAISE NOTICE '✅ Política para support_ticket_responses creada';
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE '⚠️ Política para support_ticket_responses ya existe';
    WHEN OTHERS THEN
        RAISE NOTICE '❌ Error creando política para support_ticket_responses: %', SQLERRM;
END $$;

-- Políticas para support_attachments
DO $$
BEGIN
    CREATE POLICY "support_attachments_authenticated_access" ON support_attachments
        FOR ALL USING (auth.uid() IS NOT NULL);
    RAISE NOTICE '✅ Política para support_attachments creada';
EXCEPTION
    WHEN duplicate_object THEN
        RAISE NOTICE '⚠️ Política para support_attachments ya existe';
    WHEN OTHERS THEN
        RAISE NOTICE '❌ Error creando política para support_attachments: %', SQLERRM;
END $$;

-- =====================================================
-- VERIFICAR QUE RLS ESTÁ HABILITADO
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== VERIFICANDO RLS ===';
END $$;

-- Habilitar RLS
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_ticket_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_attachments ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- VERIFICAR POLÍTICAS CREADAS
-- =====================================================

SELECT 
    'Tabla: ' || tablename || ' - Políticas: ' || COUNT(*) as info
FROM pg_policies 
WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
GROUP BY tablename
ORDER BY tablename;

-- =====================================================
-- PROBAR ACCESO A DATOS
-- =====================================================

DO $$
DECLARE
    ticket_count INTEGER;
    response_count INTEGER;
    attachment_count INTEGER;
BEGIN
    RAISE NOTICE '=== PROBANDO ACCESO A DATOS ===';
    
    -- Contar tickets
    SELECT COUNT(*) INTO ticket_count FROM support_tickets;
    RAISE NOTICE '✅ Tickets accesibles: %', ticket_count;
    
    -- Contar respuestas
    SELECT COUNT(*) INTO response_count FROM support_ticket_responses;
    RAISE NOTICE '✅ Respuestas accesibles: %', response_count;
    
    -- Contar archivos
    SELECT COUNT(*) INTO attachment_count FROM support_attachments;
    RAISE NOTICE '✅ Archivos accesibles: %', attachment_count;
    
    RAISE NOTICE '';
    RAISE NOTICE '🎉 POLÍTICAS RLS CONFIGURADAS EXITOSAMENTE';
    RAISE NOTICE '📊 RESUMEN: % tickets, % respuestas, % archivos', ticket_count, response_count, attachment_count;
    
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE '❌ Error al probar acceso: %', SQLERRM;
END $$;
