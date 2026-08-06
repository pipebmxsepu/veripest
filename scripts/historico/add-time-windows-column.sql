-- ═══════════════════════════════════════════════════════════════════════════
-- Migración: Agrega time_window_start / time_window_end a scheduled_services
-- ═══════════════════════════════════════════════════════════════════════════
-- Permite definir una ventana horaria preferida por el cliente
-- (ej. "solo entre 9:00 y 12:00"). El sistema de rutas respetará
-- estas ventanas al agrupar y calendarizar servicios.
-- ═══════════════════════════════════════════════════════════════════════════

ALTER TABLE scheduled_services
ADD COLUMN IF NOT EXISTS time_window_start TIME,
ADD COLUMN IF NOT EXISTS time_window_end TIME;
