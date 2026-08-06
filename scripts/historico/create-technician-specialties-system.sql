-- Sistema de especialidades y certificaciones para técnicos
-- Permite definir qué técnicos están certificados para qué tipos de servicios

-- Tabla de especialidades disponibles
CREATE TABLE IF NOT EXISTS technician_specialties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  
  name VARCHAR(100) NOT NULL,
  description TEXT,
  requires_certification BOOLEAN DEFAULT false,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(company_id, name)
);

-- Tabla de certificaciones de técnicos
CREATE TABLE IF NOT EXISTS technician_certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  specialty_id UUID NOT NULL REFERENCES technician_specialties(id) ON DELETE CASCADE,
  
  certification_number VARCHAR(100),
  issued_by VARCHAR(255),
  issue_date DATE,
  expiry_date DATE,
  certificate_file_url TEXT,
  
  is_active BOOLEAN DEFAULT true,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(technician_id, specialty_id)
);

-- Tabla de métricas de desempeño por técnico
CREATE TABLE IF NOT EXISTS technician_performance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  
  -- Métricas de servicios
  total_services_completed INTEGER DEFAULT 0,
  services_on_time INTEGER DEFAULT 0,
  services_delayed INTEGER DEFAULT 0,
  
  -- Métricas de calidad
  average_service_duration INTEGER DEFAULT 0, -- minutos promedio
  client_satisfaction_score DECIMAL(3,2) DEFAULT 0.00, -- 0.00 a 5.00
  quality_issues_count INTEGER DEFAULT 0,
  
  -- Métricas de eficiencia
  average_devices_per_hour DECIMAL(5,2) DEFAULT 0.00,
  product_efficiency_score DECIMAL(3,2) DEFAULT 0.00, -- 0.00 a 100.00
  
  -- Métricas financieras
  total_revenue_generated DECIMAL(12,2) DEFAULT 0.00,
  average_revenue_per_service DECIMAL(10,2) DEFAULT 0.00,
  
  -- Período de las métricas
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(technician_id, period_start, period_end)
);

-- Tabla de disponibilidad de técnicos
CREATE TABLE IF NOT EXISTS technician_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  
  -- Día de la semana (0 = domingo, 6 = sábado)
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  
  -- Horarios disponibles
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  
  is_active BOOLEAN DEFAULT true,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(technician_id, day_of_week, start_time)
);

-- Tabla de ausencias programadas
CREATE TABLE IF NOT EXISTS technician_absences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  
  absence_type VARCHAR(50) NOT NULL, -- vacation, sick_leave, training, other
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT,
  
  approved_by UUID REFERENCES user_profiles(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para optimización
CREATE INDEX IF NOT EXISTS idx_technician_certifications_technician ON technician_certifications(technician_id);
CREATE INDEX IF NOT EXISTS idx_technician_certifications_specialty ON technician_certifications(specialty_id);
CREATE INDEX IF NOT EXISTS idx_technician_certifications_active ON technician_certifications(is_active);
CREATE INDEX IF NOT EXISTS idx_technician_certifications_expiry ON technician_certifications(expiry_date);

CREATE INDEX IF NOT EXISTS idx_technician_performance_technician ON technician_performance(technician_id);
CREATE INDEX IF NOT EXISTS idx_technician_performance_period ON technician_performance(period_start, period_end);

CREATE INDEX IF NOT EXISTS idx_technician_availability_technician ON technician_availability(technician_id);
CREATE INDEX IF NOT EXISTS idx_technician_availability_day ON technician_availability(day_of_week);

CREATE INDEX IF NOT EXISTS idx_technician_absences_technician ON technician_absences(technician_id);
CREATE INDEX IF NOT EXISTS idx_technician_absences_dates ON technician_absences(start_date, end_date);

-- Trigger para actualizar métricas de desempeño cuando se completa un servicio
CREATE OR REPLACE FUNCTION update_technician_performance_metrics()
RETURNS TRIGGER AS $$
DECLARE
  service_duration INTEGER;
  current_period_start DATE;
  current_period_end DATE;
BEGIN
  -- Solo actualizar cuando un servicio se completa
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
    
    -- Calcular duración del servicio en minutos
    service_duration := EXTRACT(EPOCH FROM (NEW.completed_at - NEW.started_at)) / 60;
    
    -- Determinar el período actual (mes actual)
    current_period_start := DATE_TRUNC('month', NEW.completed_at::DATE);
    current_period_end := (DATE_TRUNC('month', NEW.completed_at::DATE) + INTERVAL '1 month - 1 day')::DATE;
    
    -- Insertar o actualizar métricas del técnico
    INSERT INTO technician_performance (
      technician_id,
      total_services_completed,
      services_on_time,
      services_delayed,
      average_service_duration,
      period_start,
      period_end
    ) VALUES (
      NEW.technician_id,
      1,
      CASE WHEN NEW.completed_at <= NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      CASE WHEN NEW.completed_at > NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      service_duration,
      current_period_start,
      current_period_end
    )
    ON CONFLICT (technician_id, period_start, period_end)
    DO UPDATE SET
      total_services_completed = technician_performance.total_services_completed + 1,
      services_on_time = technician_performance.services_on_time + 
        CASE WHEN NEW.completed_at <= NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      services_delayed = technician_performance.services_delayed + 
        CASE WHEN NEW.completed_at > NEW.scheduled_date + NEW.scheduled_time + INTERVAL '30 minutes' THEN 1 ELSE 0 END,
      average_service_duration = (
        (technician_performance.average_service_duration * technician_performance.total_services_completed + service_duration) /
        (technician_performance.total_services_completed + 1)
      ),
      updated_at = NOW();
      
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_technician_performance
  AFTER UPDATE ON scheduled_services
  FOR EACH ROW
  EXECUTE FUNCTION update_technician_performance_metrics();

-- Habilitar RLS
ALTER TABLE technician_specialties ENABLE ROW LEVEL SECURITY;
ALTER TABLE technician_certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE technician_performance ENABLE ROW LEVEL SECURITY;
ALTER TABLE technician_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE technician_absences ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
CREATE POLICY "Company users can manage their specialties" ON technician_specialties
  FOR ALL USING (
    company_id IN (
      SELECT company_id FROM user_profiles 
      WHERE id = auth.uid() AND company_id IS NOT NULL
    )
  );

CREATE POLICY "Company users can manage their technician data" ON technician_certifications
  FOR ALL USING (
    technician_id IN (
      SELECT id FROM user_profiles 
      WHERE company_id IN (
        SELECT company_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Company users can view technician performance" ON technician_performance
  FOR SELECT USING (
    technician_id IN (
      SELECT id FROM user_profiles 
      WHERE company_id IN (
        SELECT company_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Company users can manage technician availability" ON technician_availability
  FOR ALL USING (
    technician_id IN (
      SELECT id FROM user_profiles 
      WHERE company_id IN (
        SELECT company_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Company users can manage technician absences" ON technician_absences
  FOR ALL USING (
    technician_id IN (
      SELECT id FROM user_profiles 
      WHERE company_id IN (
        SELECT company_id FROM user_profiles WHERE id = auth.uid()
      )
    )
  );

-- Insertar especialidades predeterminadas para cada empresa existente
INSERT INTO technician_specialties (company_id, name, description, requires_certification)
SELECT 
  id as company_id,
  specialty_name,
  specialty_description,
  requires_cert
FROM companies
CROSS JOIN (
  VALUES 
    ('Desratización', 'Control y eliminación de roedores', true),
    ('Desinsectación', 'Control de insectos rastreros y voladores', true),
    ('Higienización', 'Sanitización y desinfección de áreas', false),
    ('Fumigación', 'Aplicación de productos químicos', true),
    ('Control de Aves', 'Manejo y control de aves plaga', false)
) AS specialties(specialty_name, specialty_description, requires_cert)
ON CONFLICT (company_id, name) DO NOTHING;
