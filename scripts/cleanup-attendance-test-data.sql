-- Limpiar datos de prueba de asistencia y permisos
-- Ejecutar en Supabase Dashboard → SQL Editor

-- Opción 1: Eliminar TODOS los registros de prueba
DELETE FROM time_clock_records;
DELETE FROM permission_requests;

-- Opción 2: Eliminar solo registros de una empresa específica
-- Reemplaza 'TU_COMPANY_ID' con el ID real de la empresa
-- DELETE FROM time_clock_records WHERE company_id = 'TU_COMPANY_ID';
-- DELETE FROM permission_requests WHERE company_id = 'TU_COMPANY_ID';

-- Verificar que se limpiaron
SELECT 'time_clock_records' as tabla, COUNT(*) as registros FROM time_clock_records
UNION ALL
SELECT 'permission_requests', COUNT(*) FROM permission_requests;
