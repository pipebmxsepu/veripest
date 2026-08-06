-- Agregar campos necesarios para técnicos

-- 1. Agregar campos a user_profiles si no existen
DO $$ 
BEGIN
    -- Agregar campo signature_url
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'user_profiles' AND column_name = 'signature_url'
    ) THEN
        ALTER TABLE user_profiles ADD COLUMN signature_url TEXT;
        COMMENT ON COLUMN user_profiles.signature_url IS 'URL de la firma digital del técnico';
    END IF;
    
    -- Agregar campo rut
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'user_profiles' AND column_name = 'rut'
    ) THEN
        ALTER TABLE user_profiles ADD COLUMN rut VARCHAR(20);
        COMMENT ON COLUMN user_profiles.rut IS 'RUT del técnico (formato chileno)';
    END IF;
END $$;

-- 2. Crear índice para búsqueda por RUT
CREATE INDEX IF NOT EXISTS idx_user_profiles_rut ON user_profiles(company_id, rut) 
WHERE rut IS NOT NULL;

-- 3. Verificar cambios
SELECT 
    'user_profiles' as tabla,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'user_profiles'
AND column_name IN ('signature_url', 'rut')
ORDER BY column_name;
