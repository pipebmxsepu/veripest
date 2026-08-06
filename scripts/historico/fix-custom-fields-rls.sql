-- Fix RLS para device_type_custom_fields: permite ver campos de tipos globales (company_id IS NULL)
-- y de tipos específicos de la compañía del usuario.

DROP POLICY IF EXISTS "company_users_device_type_custom_fields" ON device_type_custom_fields;

CREATE POLICY "company_users_device_type_custom_fields" ON device_type_custom_fields
    FOR ALL TO authenticated
    USING (
        device_type_id IN (
            SELECT id FROM device_types 
            WHERE company_id IS NULL
               OR company_id IN (SELECT company_id FROM user_profiles WHERE id = auth.uid())
        )
    );

-- Verificación
SELECT 
    tablename,
    policyname,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'device_type_custom_fields'
ORDER BY policyname;
