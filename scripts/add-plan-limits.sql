-- =====================================================
-- MIGRATION: Add limits column to plans table
-- =====================================================
-- This migration adds a JSONB `limits` column to store numeric
-- plan limits (max_admins, max_technicians) separately from
-- the `features` column which remains as string[] for display.
--
-- Run this FIRST before any code changes.
-- =====================================================

-- Step 1: Add limits column
ALTER TABLE plans ADD COLUMN IF NOT EXISTS limits jsonb;

-- Step 2: Check existing plan names (run this manually first)
-- SELECT id, name, features FROM plans;

-- Step 3: Update plans with limits based on actual names
-- The following UPDATEs use flexible matching to handle different plan names.
-- Adjust the WHERE clauses if your plan names differ.

-- Plan Inicio / Básico / Starter (2 admins, 3 técnicos)
UPDATE plans SET limits = '{"max_admins": 2, "max_technicians": 3}'::jsonb
WHERE name ILIKE '%inicio%'
   OR name ILIKE '%básico%'
   OR name ILIKE '%basico%'
   OR name ILIKE '%starter%'
   OR name ILIKE '%plan veripest%estándar%'
   OR name ILIKE '%plan veripest%estandar%';

-- Plan Operación / Professional (3 admins, 7 técnicos)
UPDATE plans SET limits = '{"max_admins": 3, "max_technicians": 7}'::jsonb
WHERE name ILIKE '%operacion%'
   OR name ILIKE '%operación%'
   OR name ILIKE '%professional%'
   OR name ILIKE '%profesional%';

-- Plan Corporativo / Enterprise (ilimitado)
UPDATE plans SET limits = '{"max_admins": null, "max_technicians": null}'::jsonb
WHERE name ILIKE '%corporativo%'
   OR name ILIKE '%enterprise%'
   OR name ILIKE '%empresarial%';

-- Step 4: If no plans exist yet, insert the 3 default plans
INSERT INTO plans (name, description, suggested_price, billing_cycle, features, limits, is_active)
SELECT
  'Inicio',
  'Ideal para empresas pequeñas con 1-3 técnicos',
  79990.00,
  'monthly',
  '["Hasta 2 administradores", "Hasta 3 técnicos", "Clientes ilimitados", "Servicios ilimitados", "Certificados PDF + QR", "Inventario y bodegas", "Recordatorios de cobro automáticos", "Soporte chat y email 24/7", "Onboarding incluido"]'::jsonb,
  '{"max_admins": 2, "max_technicians": 3}'::jsonb,
  true
WHERE NOT EXISTS (SELECT 1 FROM plans WHERE name = 'Inicio');

INSERT INTO plans (name, description, suggested_price, billing_cycle, features, limits, is_active)
SELECT
  'Operación',
  'Para empresas en crecimiento con 4-7 técnicos',
  159990.00,
  'monthly',
  '["Hasta 3 administradores", "Hasta 7 técnicos", "Clientes ilimitados", "Servicios ilimitados", "Certificados PDF + QR", "Inventario y bodegas", "Recordatorios de cobro automáticos", "Registro asistencia GPS con historial y alertas horas extra", "Soporte chat y email 24/7 prioritario", "Onboarding incluido"]'::jsonb,
  '{"max_admins": 3, "max_technicians": 7}'::jsonb,
  true
WHERE NOT EXISTS (SELECT 1 FROM plans WHERE name = 'Operación');

INSERT INTO plans (name, description, suggested_price, billing_cycle, features, limits, is_active)
SELECT
  'Corporativo',
  'Para empresas grandes sin límites',
  299990.00,
  'monthly',
  '["Administradores ilimitados", "Técnicos ilimitados", "Clientes ilimitados", "Servicios ilimitados", "Certificados PDF + QR", "Inventario y bodegas", "Recordatorios de cobro automáticos", "Asistencia GPS + exportación para liquidaciones", "Soporte WhatsApp directo", "Onboarding incluido"]'::jsonb,
  '{"max_admins": null, "max_technicians": null}'::jsonb,
  true
WHERE NOT EXISTS (SELECT 1 FROM plans WHERE name = 'Corporativo');

-- Step 5: Verify
-- SELECT name, limits, features FROM plans ORDER BY suggested_price;
