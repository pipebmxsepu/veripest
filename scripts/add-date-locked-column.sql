-- ═══════════════════════════════════════════════════════════════════════════
-- Migración: Agrega is_date_locked a scheduled_services
-- ═══════════════════════════════════════════════════════════════════════════
-- Permite marcar servicios con fecha fija que no deben ser
-- reagrupados por el sistema de sugerencias de rutas.
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE scheduled_services
ADD COLUMN IF NOT EXISTS is_date_locked BOOLEAN NOT NULL DEFAULT false;
