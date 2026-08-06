-- ============================================================
-- MIGRACIÓN: Control de Jornada Laboral y Permisos
-- ============================================================

-- 1. TABLA: time_clock_records (marcaciones de jornada)
CREATE TABLE IF NOT EXISTS time_clock_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  record_type TEXT NOT NULL CHECK (record_type IN ('work_start', 'lunch_start', 'lunch_end', 'work_end')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  latitude DECIMAL(10, 7),
  longitude DECIMAL(10, 7),
  gps_accuracy_meters DECIMAL(8, 2),
  recorded_by UUID NOT NULL REFERENCES user_profiles(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_time_clock_records_technician_date ON time_clock_records(technician_id, recorded_at);
CREATE INDEX idx_time_clock_records_company ON time_clock_records(company_id);

-- 2. TABLA: work_schedules (horarios laborales)
CREATE TABLE IF NOT EXISTS work_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  schedule_name VARCHAR(255) NOT NULL DEFAULT 'Horario estándar',
  start_time TIME NOT NULL DEFAULT '08:00',
  end_time TIME NOT NULL DEFAULT '17:00',
  lunch_start TIME NOT NULL DEFAULT '12:00',
  lunch_end TIME NOT NULL DEFAULT '13:00',
  work_monday BOOLEAN DEFAULT true,
  work_tuesday BOOLEAN DEFAULT true,
  work_wednesday BOOLEAN DEFAULT true,
  work_thursday BOOLEAN DEFAULT true,
  work_friday BOOLEAN DEFAULT true,
  work_saturday BOOLEAN DEFAULT false,
  work_sunday BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_work_schedules_technician ON work_schedules(technician_id);

-- 3. TABLA: permission_requests (solicitudes de permiso)
CREATE TABLE IF NOT EXISTS permission_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  permission_type TEXT NOT NULL CHECK (permission_type IN ('half_day', 'full_day', 'vacation')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  permission_date DATE,
  start_time TIME,
  end_time TIME,
  start_date DATE,
  end_date DATE,
  total_days INTEGER DEFAULT 0,
  reason TEXT NOT NULL,
  admin_notes TEXT,
  approved_by UUID REFERENCES user_profiles(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_permission_requests_technician ON permission_requests(technician_id);
CREATE INDEX idx_permission_requests_company ON permission_requests(company_id);
CREATE INDEX idx_permission_requests_status ON permission_requests(status);

-- 4. TABLA: chilean_holidays (feriados chilenos)
CREATE TABLE IF NOT EXISTS chilean_holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_date DATE NOT NULL UNIQUE,
  holiday_name TEXT NOT NULL,
  is_recurring BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Feriados chilenos 2024-2030
INSERT INTO chilean_holidays (holiday_date, holiday_name, is_recurring) VALUES
  ('2024-01-01', 'Año Nuevo', true),
  ('2024-04-03', 'Viernes Santo', false),
  ('2024-04-07', 'Día de las Glorias Navales', false),
  ('2024-05-01', 'Día del Trabajo', true),
  ('2024-05-21', 'Día de las Glorias del Ejército', true),
  ('2024-06-20', 'San Pedro y San Pablo', false),
  ('2024-06-26', 'Virgen del Carmen', true),
  ('2024-08-15', 'Asunción de la Virgen', true),
  ('2024-09-16', 'Independencia Nacional (feriado)', false),
  ('2024-09-18', 'Independencia Nacional', true),
  ('2024-09-19', 'Glorias del Ejército', true),
  ('2024-10-12', 'Encuentro de Dos Mundos', false),
  ('2024-10-31', 'Día de las Iglesias Evangélicas', false),
  ('2024-11-01', 'Día de los Santos', true),
  ('2024-12-08', 'Inmaculada Concepción', true),
  ('2024-12-25', 'Navidad', true),
  ('2025-01-01', 'Año Nuevo', true),
  ('2025-04-18', 'Viernes Santo', false),
  ('2025-04-19', 'Sábado Santo', false),
  ('2025-04-20', 'Día de las Glorias Navales', false),
  ('2025-05-01', 'Día del Trabajo', true),
  ('2025-05-21', 'Día de las Glorias del Ejército', true),
  ('2025-06-20', 'San Pedro y San Pablo', false),
  ('2025-06-26', 'Virgen del Carmen', true),
  ('2025-08-15', 'Asunción de la Virgen', true),
  ('2025-09-17', 'Independencia Nacional (feriado)', false),
  ('2025-09-18', 'Independencia Nacional', true),
  ('2025-09-19', 'Glorias del Ejército', true),
  ('2025-10-12', 'Encuentro de Dos Mundos', false),
  ('2025-10-31', 'Día de las Iglesias Evangélicas', false),
  ('2025-11-01', 'Día de los Santos', true),
  ('2025-12-08', 'Inmaculada Concepción', true),
  ('2025-12-25', 'Navidad', true),
  ('2026-01-01', 'Año Nuevo', true),
  ('2026-04-03', 'Viernes Santo', false),
  ('2026-04-04', 'Sábado Santo', false),
  ('2026-04-05', 'Día de las Glorias Navales', false),
  ('2026-05-01', 'Día del Trabajo', true),
  ('2026-05-21', 'Día de las Glorias del Ejército', true),
  ('2026-06-20', 'San Pedro y San Pablo', false),
  ('2026-06-26', 'Virgen del Carmen', true),
  ('2026-08-15', 'Asunción de la Virgen', true),
  ('2026-09-16', 'Independencia Nacional (feriado)', false),
  ('2026-09-18', 'Independencia Nacional', true),
  ('2026-09-19', 'Glorias del Ejército', true),
  ('2026-10-12', 'Encuentro de Dos Mundos', false),
  ('2026-10-31', 'Día de las Iglesias Evangélicas', false),
  ('2026-11-01', 'Día de los Santos', true),
  ('2026-12-08', 'Inmaculada Concepción', true),
  ('2026-12-25', 'Navidad', true)
ON CONFLICT (holiday_date) DO NOTHING;

-- 5. TABLA: attendance_corrections (correcciones con trazabilidad)
CREATE TABLE IF NOT EXISTS attendance_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id UUID NOT NULL REFERENCES time_clock_records(id) ON DELETE CASCADE,
  corrected_by UUID NOT NULL REFERENCES user_profiles(id),
  original_value TIMESTAMPTZ NOT NULL,
  corrected_value TIMESTAMPTZ NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_attendance_corrections_record ON attendance_corrections(record_id);

-- 6. Actualizar plans.limits con attendance_enabled
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'plans' AND column_name = 'limits') THEN
    UPDATE plans SET limits = limits || '{"attendance_enabled": false}'::jsonb WHERE name ILIKE '%inicio%' OR name ILIKE '%starter%' OR name ILIKE '%basico%';
    UPDATE plans SET limits = limits || '{"attendance_enabled": true}'::jsonb WHERE name ILIKE '%operacion%' OR name ILIKE '%professional%';
    UPDATE plans SET limits = limits || '{"attendance_enabled": true}'::jsonb WHERE name ILIKE '%corporativo%' OR name ILIKE '%enterprise%';
  END IF;
END $$;

-- 7. RLS (Row Level Security)
ALTER TABLE time_clock_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE permission_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE chilean_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_corrections ENABLE ROW LEVEL SECURITY;

-- Políticas para time_clock_records
CREATE POLICY "Technicians can view own clock records" ON time_clock_records
  FOR SELECT USING (technician_id = auth.uid());

CREATE POLICY "Technicians can insert own clock records" ON time_clock_records
  FOR INSERT WITH CHECK (technician_id = auth.uid());

CREATE POLICY "Admins can view all clock records in company" ON time_clock_records
  FOR SELECT USING (
    company_id IN (
      SELECT company_id FROM user_profiles WHERE id = auth.uid() AND role = 'company_admin'
    )
  );

CREATE POLICY "Admins can insert clock records in company" ON time_clock_records
  FOR INSERT WITH CHECK (
    company_id IN (
      SELECT company_id FROM user_profiles WHERE id = auth.uid() AND role = 'company_admin'
    )
  );

CREATE POLICY "Global admins can view all clock records" ON time_clock_records
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'global_admin')
  );

-- Políticas para work_schedules
CREATE POLICY "Technicians can view own schedule" ON work_schedules
  FOR SELECT USING (technician_id = auth.uid());

CREATE POLICY "Admins can manage schedules in company" ON work_schedules
  FOR ALL USING (
    company_id IN (
      SELECT company_id FROM user_profiles WHERE id = auth.uid() AND role = 'company_admin'
    )
  );

CREATE POLICY "Global admins can manage all schedules" ON work_schedules
  FOR ALL USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'global_admin')
  );

-- Políticas para permission_requests
CREATE POLICY "Technicians can view own requests" ON permission_requests
  FOR SELECT USING (technician_id = auth.uid());

CREATE POLICY "Technicians can create own requests" ON permission_requests
  FOR INSERT WITH CHECK (technician_id = auth.uid());

CREATE POLICY "Technicians can update own pending requests" ON permission_requests
  FOR UPDATE USING (technician_id = auth.uid() AND status = 'pending');

CREATE POLICY "Admins can view company requests" ON permission_requests
  FOR SELECT USING (
    company_id IN (
      SELECT company_id FROM user_profiles WHERE id = auth.uid() AND role = 'company_admin'
    )
  );

CREATE POLICY "Admins can update company requests" ON permission_requests
  FOR UPDATE USING (
    company_id IN (
      SELECT company_id FROM user_profiles WHERE id = auth.uid() AND role = 'company_admin'
    )
  );

CREATE POLICY "Global admins can view all requests" ON permission_requests
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'global_admin')
  );

-- Políticas para chilean_holidays (lectura pública autenticada)
CREATE POLICY "Authenticated users can view holidays" ON chilean_holidays
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Global admins can manage holidays" ON chilean_holidays
  FOR ALL USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'global_admin')
  );

-- Políticas para attendance_corrections
CREATE POLICY "Admins can view company corrections" ON attendance_corrections
  FOR SELECT USING (
    corrected_by IN (
      SELECT id FROM user_profiles WHERE company_id IN (
        SELECT company_id FROM user_profiles WHERE id = auth.uid() AND role = 'company_admin'
      )
    )
  );

CREATE POLICY "Admins can insert company corrections" ON attendance_corrections
  FOR INSERT WITH CHECK (
    corrected_by IN (
      SELECT id FROM user_profiles WHERE company_id IN (
        SELECT company_id FROM user_profiles WHERE id = auth.uid() AND role = 'company_admin'
      )
    )
  );

CREATE POLICY "Global admins can view all corrections" ON attendance_corrections
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'global_admin')
  );
