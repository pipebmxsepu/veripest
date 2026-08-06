-- Agregar campo de jornada laboral máxima a técnicos
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS max_daily_minutes INTEGER DEFAULT 420;

COMMENT ON COLUMN user_profiles.max_daily_minutes IS 'Máximo de minutos de trabajo en terreno por día (default 420 = 7 horas)';

-- Actualizar técnicos existentes con valor por defecto
UPDATE user_profiles SET max_daily_minutes = 420 WHERE role = 'technician' AND max_daily_minutes IS NULL;
