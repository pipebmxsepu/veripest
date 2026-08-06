-- Script para arreglar las políticas RLS del sistema de soporte
-- Ejecutar en Supabase SQL Editor (PRODUCCIÓN)

-- =====================================================
-- ELIMINAR POLÍTICAS EXISTENTES PROBLEMÁTICAS
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== ELIMINANDO POLÍTICAS EXISTENTES ===';
END $$;

-- Eliminar políticas existentes de support_tickets
DROP POLICY IF EXISTS "Users can view all support tickets" ON support_tickets;
DROP POLICY IF EXISTS "Users can insert support tickets" ON support_tickets;
DROP POLICY IF EXISTS "Users can update support tickets" ON support_tickets;
DROP POLICY IF EXISTS "Users can delete support tickets" ON support_tickets;
DROP POLICY IF EXISTS "Enable read access for all users" ON support_tickets;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON support_tickets;
DROP POLICY IF EXISTS "Enable update for authenticated users only" ON support_tickets;
DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON support_tickets;

-- Eliminar políticas existentes de support_ticket_responses
DROP POLICY IF EXISTS "Users can view all support ticket responses" ON support_ticket_responses;
DROP POLICY IF EXISTS "Users can insert support ticket responses" ON support_ticket_responses;
DROP POLICY IF EXISTS "Users can update support ticket responses" ON support_ticket_responses;
DROP POLICY IF EXISTS "Users can delete support ticket responses" ON support_ticket_responses;
DROP POLICY IF EXISTS "Enable read access for all users" ON support_ticket_responses;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON support_ticket_responses;
DROP POLICY IF EXISTS "Enable update for authenticated users only" ON support_ticket_responses;
DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON support_ticket_responses;

-- Eliminar políticas existentes de support_attachments
DROP POLICY IF EXISTS "Users can view all support attachments" ON support_attachments;
DROP POLICY IF EXISTS "Users can insert support attachments" ON support_attachments;
DROP POLICY IF EXISTS "Users can update support attachments" ON support_attachments;
DROP POLICY IF EXISTS "Users can delete support attachments" ON support_attachments;
DROP POLICY IF EXISTS "Enable read access for all users" ON support_attachments;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON support_attachments;
DROP POLICY IF EXISTS "Enable update for authenticated users only" ON support_attachments;
DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON support_attachments;

-- =====================================================
-- CREAR POLÍTICAS PERMISIVAS PARA DESARROLLO
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== CREANDO POLÍTICAS PERMISIVAS ===';
END $$;

-- Políticas para support_tickets
CREATE POLICY "Allow all operations for authenticated users" ON support_tickets
    FOR ALL USING (auth.uid() IS NOT NULL);

-- Políticas para support_ticket_responses
CREATE POLICY "Allow all operations for authenticated users" ON support_ticket_responses
    FOR ALL USING (auth.uid() IS NOT NULL);

-- Políticas para support_attachments
CREATE POLICY "Allow all operations for authenticated users" ON support_attachments
    FOR ALL USING (auth.uid() IS NOT NULL);

-- =====================================================
-- VERIFICAR QUE RLS ESTÁ HABILITADO
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== VERIFICANDO RLS ===';
END $$;

-- Habilitar RLS si no está habilitado
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_ticket_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_attachments ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- VERIFICAR POLÍTICAS CREADAS
-- =====================================================

SELECT 
    'Políticas creadas para: ' || tablename as info
FROM pg_policies 
WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
GROUP BY tablename;

-- =====================================================
-- PROBAR ACCESO
-- =====================================================

DO $$
DECLARE
    ticket_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO ticket_count FROM support_tickets;
    RAISE NOTICE '✅ Tickets accesibles después de actualizar políticas: %', ticket_count;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE '❌ Error al acceder a tickets: %', SQLERRM;
END $$;

DO $$
BEGIN
    RAISE NOTICE '=== POLÍTICAS RLS ACTUALIZADAS EXITOSAMENTE ===';
END $$;
