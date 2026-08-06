-- Verificar que tenemos datos para analytics
-- Ejecutar en Supabase SQL Editor

-- 1. Verificar empresas
SELECT 
  'EMPRESAS' as tabla,
  COUNT(*) as total,
  COUNT(CASE WHEN status = 'active' THEN 1 END) as activas,
  COUNT(CASE WHEN status = 'trial' THEN 1 END) as prueba,
  COUNT(CASE WHEN status = 'inactive' THEN 1 END) as inactivas
FROM companies;

-- 2. Verificar suscripciones
SELECT 
  'SUSCRIPCIONES' as tabla,
  COUNT(*) as total,
  COUNT(CASE WHEN status = 'active' THEN 1 END) as activas,
  SUM(CASE WHEN status = 'active' THEN monthly_price ELSE 0 END) as ingresos_mensuales_totales
FROM company_subscriptions;

-- 3. Verificar facturas
SELECT 
  'FACTURAS' as tabla,
  COUNT(*) as total,
  COUNT(CASE WHEN status = 'paid' THEN 1 END) as pagadas,
  COUNT(CASE WHEN status = 'pending' THEN 1 END) as pendientes,
  SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as ingresos_totales
FROM invoices;

-- 4. Verificar planes
SELECT 
  'PLANES' as tabla,
  COUNT(*) as total,
  COUNT(CASE WHEN is_active = true THEN 1 END) as activos
FROM plans;
