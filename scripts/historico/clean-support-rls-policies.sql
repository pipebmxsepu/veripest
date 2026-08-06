-- Script para limpiar políticas RLS duplicadas del sistema de soporte
-- Ejecutar en Supabase SQL Editor (PRODUCCIÓN)

-- =====================================================
-- MOSTRAR POLÍTICAS ACTUALES
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== POLÍTICAS RLS ACTUALES ===';
END $$;

-- Mostrar todas las políticas de soporte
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
-- ELIMINAR TODAS LAS POLÍTICAS EXISTENTES
-- =====================================================

DO $$
DECLARE
    policy_record RECORD;
BEGIN
    RAISE NOTICE '=== ELIMINANDO POLÍTICAS DUPLICADAS ===';
    
    -- Eliminar políticas de support_tickets
    FOR policy_record IN 
        SELECT policyname FROM pg_policies 
        WHERE tablename = 'support_tickets'
    LOOP
        BEGIN
            EXECUTE format('DROP POLICY IF EXISTS %I ON support_tickets', policy_record.policyname);
            RAISE NOTICE '✅ Eliminada política: % de support_tickets', policy_record.policyname;
        EXCEPTION
            WHEN OTHERS THEN
                RAISE NOTICE '⚠️ Error eliminando política %: %', policy_record.policyname, SQLERRM;
        END;
    END LOOP;
    
    -- Eliminar políticas de support_ticket_responses
    FOR policy_record IN 
        SELECT policyname FROM pg_policies 
        WHERE tablename = 'support_ticket_responses'
    LOOP
        BEGIN
            EXECUTE format('DROP POLICY IF EXISTS %I ON support_ticket_responses', policy_record.policyname);
            RAISE NOTICE '✅ Eliminada política: % de support_ticket_responses', policy_record.policyname;
        EXCEPTION
            WHEN OTHERS THEN
                RAISE NOTICE '⚠️ Error eliminando política %: %', policy_record.policyname, SQLERRM;
        END;
    END LOOP;
    
    -- Eliminar políticas de support_attachments
    FOR policy_record IN 
        SELECT policyname FROM pg_policies 
        WHERE tablename = 'support_attachments'
    LOOP
        BEGIN
            EXECUTE format('DROP POLICY IF EXISTS %I ON support_attachments', policy_record.policyname);
            RAISE NOTICE '✅ Eliminada política: % de support_attachments', policy_record.policyname;
        EXCEPTION
            WHEN OTHERS THEN
                RAISE NOTICE '⚠️ Error eliminando política %: %', policy_record.policyname, SQLERRM;
        END;
    END LOOP;
END $$;

-- =====================================================
-- CREAR POLÍTICAS LIMPIAS Y ÚNICAS
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== CREANDO POLÍTICAS LIMPIAS ===';
END $$;

-- Habilitar RLS en todas las tablas
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_ticket_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_attachments ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- POLÍTICAS PARA SUPPORT_TICKETS
-- =====================================================

-- Política para SELECT (lectura)
CREATE POLICY "support_tickets_select_policy" ON support_tickets
    FOR SELECT
    USING (auth.role() = 'authenticated');

-- Política para INSERT (creación)
CREATE POLICY "support_tickets_insert_policy" ON support_tickets
    FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');

-- Política para UPDATE (actualización)
CREATE POLICY "support_tickets_update_policy" ON support_tickets
    FOR UPDATE
    USING (auth.role() = 'authenticated')
    WITH CHECK (auth.role() = 'authenticated');

-- Política para DELETE (eliminación)
CREATE POLICY "support_tickets_delete_policy" ON support_tickets
    FOR DELETE
    USING (auth.role() = 'authenticated');

-- =====================================================
-- POLÍTICAS PARA SUPPORT_TICKET_RESPONSES
-- =====================================================

-- Política para SELECT (lectura)
CREATE POLICY "support_responses_select_policy" ON support_ticket_responses
    FOR SELECT
    USING (auth.role() = 'authenticated');

-- Política para INSERT (creación)
CREATE POLICY "support_responses_insert_policy" ON support_ticket_responses
    FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');

-- Política para UPDATE (actualización)
CREATE POLICY "support_responses_update_policy" ON support_ticket_responses
    FOR UPDATE
    USING (auth.role() = 'authenticated')
    WITH CHECK (auth.role() = 'authenticated');

-- Política para DELETE (eliminación)
CREATE POLICY "support_responses_delete_policy" ON support_ticket_responses
    FOR DELETE
    USING (auth.role() = 'authenticated');

-- =====================================================
-- POLÍTICAS PARA SUPPORT_ATTACHMENTS
-- =====================================================

-- Política para SELECT (lectura)
CREATE POLICY "support_attachments_select_policy" ON support_attachments
    FOR SELECT
    USING (auth.role() = 'authenticated');

-- Política para INSERT (creación)
CREATE POLICY "support_attachments_insert_policy" ON support_attachments
    FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');

-- Política para UPDATE (actualización)
CREATE POLICY "support_attachments_update_policy" ON support_attachments
    FOR UPDATE
    USING (auth.role() = 'authenticated')
    WITH CHECK (auth.role() = 'authenticated');

-- Política para DELETE (eliminación)
CREATE POLICY "support_attachments_delete_policy" ON support_attachments
    FOR DELETE
    USING (auth.role() = 'authenticated');

-- =====================================================
-- VERIFICACIÓN FINAL
-- =====================================================

DO $$
BEGIN
    RAISE NOTICE '=== VERIFICACIÓN FINAL ===';
END $$;

-- Contar políticas por tabla
SELECT 
    tablename,
    COUNT(*) as policy_count,
    '✅ Políticas configuradas' as status
FROM pg_policies 
WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
GROUP BY tablename
ORDER BY tablename;

-- Mostrar todas las políticas nuevas
SELECT 
    tablename,
    policyname,
    cmd as operation,
    '✅ Política activa' as status
FROM pg_policies 
WHERE tablename IN ('support_tickets', 'support_ticket_responses', 'support_attachments')
ORDER BY tablename, cmd;

DO $$
BEGIN
    RAISE NOTICE '🎉 LIMPIEZA DE POLÍTICAS RLS COMPLETADA';
    RAISE NOTICE '📊 Cada tabla debe tener exactamente 4 políticas (SELECT, INSERT, UPDATE, DELETE)';
END $$;
