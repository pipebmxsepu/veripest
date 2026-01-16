-- Tabla de estados de servicio
CREATE TABLE IF NOT EXISTS service_statuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) NOT NULL UNIQUE,
  color VARCHAR(20) DEFAULT '#6B7280',
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insertar estados por defecto
INSERT INTO service_statuses (name, code, color, description, sort_order) VALUES
  ('Planificado', 'scheduled', '#3B82F6', 'Servicio programado pendiente de ejecución', 1),
  ('En Progreso', 'in_progress', '#F59E0B', 'Servicio actualmente en ejecución', 2),
  ('Por Validar', 'pending_validation', '#F97316', 'Servicio completado pendiente de validación', 3),
  ('Completado', 'completed', '#10B981', 'Servicio finalizado exitosamente', 4),
  ('Cancelado', 'cancelled', '#EF4444', 'Servicio cancelado', 5)
ON CONFLICT (code) DO NOTHING;
