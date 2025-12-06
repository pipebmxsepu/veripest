-- Eliminar políticas existentes si existen
DROP POLICY IF EXISTS "Admin can manage system settings" ON system_settings;
DROP POLICY IF EXISTS "Admin can manage notification templates" ON notification_templates;

-- Crear políticas RLS corregidas para system_settings
CREATE POLICY "Admin can manage system settings" ON system_settings
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up
            WHERE up.id = auth.uid()
            AND up.role = 'global_admin'
        )
    );

-- Crear políticas RLS corregidas para notification_templates
CREATE POLICY "Admin can manage notification templates" ON notification_templates
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM user_profiles up
            WHERE up.id = auth.uid()
            AND up.role = 'global_admin'
        )
    );

-- Verificar que las políticas se crearon correctamente
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies 
WHERE tablename IN ('system_settings', 'notification_templates')
ORDER BY tablename, policyname;
