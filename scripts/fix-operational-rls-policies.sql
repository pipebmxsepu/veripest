-- =====================================================
-- CORRECCIÓN DE POLÍTICAS RLS
-- Arregla políticas que hacen referencia a company_id
-- en tablas que no tienen esa columna directamente
-- =====================================================

-- Eliminar políticas problemáticas
DROP POLICY IF EXISTS "company_users_product_purchases" ON product_purchases;
DROP POLICY IF EXISTS "company_users_device_type_custom_fields" ON device_type_custom_fields;
DROP POLICY IF EXISTS "company_users_client_location_devices" ON client_location_devices;
DROP POLICY IF EXISTS "company_users_client_location_contacts" ON client_location_contacts;
DROP POLICY IF EXISTS "company_users_client_documents" ON client_documents;
DROP POLICY IF EXISTS "company_users_service_recurrence_config" ON service_recurrence_config;
DROP POLICY IF EXISTS "company_users_device_inspections" ON device_inspections;
DROP POLICY IF EXISTS "company_users_service_product_usage" ON service_product_usage;
DROP POLICY IF EXISTS "company_users_inventory_alerts" ON inventory_alerts;

-- =====================================================
-- POLÍTICAS CORREGIDAS
-- =====================================================

-- product_purchases: obtiene company_id de expenses
CREATE POLICY "company_users_product_purchases" ON product_purchases
    FOR ALL TO authenticated
    USING (
        expense_id IN (
            SELECT id FROM expenses 
            WHERE company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- device_type_custom_fields: obtiene company_id de device_types
CREATE POLICY "company_users_device_type_custom_fields" ON device_type_custom_fields
    FOR ALL TO authenticated
    USING (
        device_type_id IN (
            SELECT id FROM device_types 
            WHERE company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- client_location_devices: obtiene company_id de client_locations -> clients
CREATE POLICY "company_users_client_location_devices" ON client_location_devices
    FOR ALL TO authenticated
    USING (
        location_id IN (
            SELECT cl.id FROM client_locations cl
            JOIN clients c ON cl.client_id = c.id
            WHERE c.company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- client_location_contacts: obtiene company_id de client_locations -> clients
CREATE POLICY "company_users_client_location_contacts" ON client_location_contacts
    FOR ALL TO authenticated
    USING (
        location_id IN (
            SELECT cl.id FROM client_locations cl
            JOIN clients c ON cl.client_id = c.id
            WHERE c.company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- client_documents: obtiene company_id de clients
CREATE POLICY "company_users_client_documents" ON client_documents
    FOR ALL TO authenticated
    USING (
        client_id IN (
            SELECT id FROM clients 
            WHERE company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- service_recurrence_config: obtiene company_id de scheduled_services
CREATE POLICY "company_users_service_recurrence_config" ON service_recurrence_config
    FOR ALL TO authenticated
    USING (
        scheduled_service_id IN (
            SELECT id FROM scheduled_services 
            WHERE company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- device_inspections: obtiene company_id de service_executions -> scheduled_services
CREATE POLICY "company_users_device_inspections" ON device_inspections
    FOR ALL TO authenticated
    USING (
        service_execution_id IN (
            SELECT se.id FROM service_executions se
            JOIN scheduled_services ss ON se.scheduled_service_id = ss.id
            WHERE ss.company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- service_product_usage: obtiene company_id de service_executions -> scheduled_services
CREATE POLICY "company_users_service_product_usage" ON service_product_usage
    FOR ALL TO authenticated
    USING (
        service_execution_id IN (
            SELECT se.id FROM service_executions se
            JOIN scheduled_services ss ON se.scheduled_service_id = ss.id
            WHERE ss.company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- inventory_alerts: obtiene company_id de inventory_products
CREATE POLICY "company_users_inventory_alerts" ON inventory_alerts
    FOR ALL TO authenticated
    USING (
        product_id IN (
            SELECT id FROM inventory_products 
            WHERE company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- =====================================================
-- VERIFICACIÓN
-- =====================================================

-- Mostrar todas las políticas creadas
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN (
    'product_purchases', 'device_type_custom_fields', 
    'client_location_devices', 'client_location_contacts',
    'client_documents', 'service_recurrence_config',
    'device_inspections', 'service_product_usage', 'inventory_alerts'
)
ORDER BY tablename, policyname;
