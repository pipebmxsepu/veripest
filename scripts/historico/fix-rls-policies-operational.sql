-- =====================================================
-- CORREGIR POLÍTICAS RLS - SISTEMA OPERATIVO
-- =====================================================

-- Eliminar políticas existentes que puedan estar mal
DROP POLICY IF EXISTS "company_users_expense_categories" ON expense_categories;
DROP POLICY IF EXISTS "company_users_expenses" ON expenses;
DROP POLICY IF EXISTS "company_users_inventory_products" ON inventory_products;
DROP POLICY IF EXISTS "company_users_technician_warehouses" ON technician_warehouses;
DROP POLICY IF EXISTS "company_users_warehouse_transfers" ON warehouse_transfers;
DROP POLICY IF EXISTS "company_users_product_purchases" ON product_purchases;
DROP POLICY IF EXISTS "company_users_inventory_movements" ON inventory_movements;
DROP POLICY IF EXISTS "company_users_clients" ON clients;
DROP POLICY IF EXISTS "company_users_client_locations" ON client_locations;
DROP POLICY IF EXISTS "company_users_client_location_devices" ON client_location_devices;
DROP POLICY IF EXISTS "company_users_client_location_contacts" ON client_location_contacts;
DROP POLICY IF EXISTS "company_users_client_service_agreements" ON client_service_agreements;
DROP POLICY IF EXISTS "company_users_client_documents" ON client_documents;
DROP POLICY IF EXISTS "company_users_service_types" ON service_types;
DROP POLICY IF EXISTS "company_users_scheduled_services" ON scheduled_services;
DROP POLICY IF EXISTS "company_users_service_recurrence_config" ON service_recurrence_config;
DROP POLICY IF EXISTS "company_users_service_executions" ON service_executions;
DROP POLICY IF EXISTS "company_users_device_inspections" ON device_inspections;
DROP POLICY IF EXISTS "company_users_service_product_usage" ON service_product_usage;

-- =====================================================
-- GRUPO 1: TABLAS CON company_id DIRECTO
-- =====================================================

DO $$
DECLARE
    tables text[] := ARRAY[
        'expense_categories',
        'expenses', 
        'inventory_products', 
        'technician_warehouses',
        'warehouse_transfers',
        'inventory_movements',
        'clients',
        'service_types'
    ];
    t text;
BEGIN
    FOREACH t IN ARRAY tables
    LOOP
        EXECUTE format('
            CREATE POLICY "company_users_%I" ON %I
                FOR ALL TO authenticated
                USING (
                    company_id IN (
                        SELECT company_id FROM user_profiles 
                        WHERE id = auth.uid()
                    )
                )
        ', t, t);
    END LOOP;
END $$;

-- =====================================================
-- GRUPO 2: TABLAS SIN company_id DIRECTO
-- =====================================================

-- product_purchases (hereda de expense)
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

-- client_locations (hereda de clients)
CREATE POLICY "company_users_client_locations" ON client_locations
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

-- client_location_devices (hereda de client_locations -> clients)
CREATE POLICY "company_users_client_location_devices" ON client_location_devices
    FOR ALL TO authenticated
    USING (
        location_id IN (
            SELECT cl.id FROM client_locations cl
            INNER JOIN clients c ON c.id = cl.client_id
            WHERE c.company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- client_location_contacts (hereda de client_locations -> clients)
CREATE POLICY "company_users_client_location_contacts" ON client_location_contacts
    FOR ALL TO authenticated
    USING (
        location_id IN (
            SELECT cl.id FROM client_locations cl
            INNER JOIN clients c ON c.id = cl.client_id
            WHERE c.company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
    );

-- client_service_agreements (hereda de clients)
CREATE POLICY "company_users_client_service_agreements" ON client_service_agreements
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

-- client_documents (hereda de clients)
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

-- scheduled_services (tiene company_id directo, pero necesita lógica especial para técnicos)
CREATE POLICY "company_users_scheduled_services" ON scheduled_services
    FOR ALL TO authenticated
    USING (
        company_id IN (
            SELECT company_id FROM user_profiles 
            WHERE id = auth.uid()
        )
        OR technician_id = auth.uid()
    );

-- service_recurrence_config (hereda de scheduled_services)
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

-- service_executions (hereda de scheduled_services)
CREATE POLICY "company_users_service_executions" ON service_executions
    FOR ALL TO authenticated
    USING (
        scheduled_service_id IN (
            SELECT id FROM scheduled_services 
            WHERE company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
        )
        OR technician_id = auth.uid()
    );

-- device_inspections (hereda de service_executions -> scheduled_services)
CREATE POLICY "company_users_device_inspections" ON device_inspections
    FOR ALL TO authenticated
    USING (
        service_execution_id IN (
            SELECT se.id FROM service_executions se
            INNER JOIN scheduled_services ss ON ss.id = se.scheduled_service_id
            WHERE ss.company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
            OR se.technician_id = auth.uid()
        )
    );

-- service_product_usage (hereda de service_executions -> scheduled_services)
CREATE POLICY "company_users_service_product_usage" ON service_product_usage
    FOR ALL TO authenticated
    USING (
        service_execution_id IN (
            SELECT se.id FROM service_executions se
            INNER JOIN scheduled_services ss ON ss.id = se.scheduled_service_id
            WHERE ss.company_id IN (
                SELECT company_id FROM user_profiles 
                WHERE id = auth.uid()
            )
            OR se.technician_id = auth.uid()
        )
    );

-- =====================================================
-- POLÍTICAS ESPECIALES
-- =====================================================

-- Técnicos solo pueden ver su propia bodega
CREATE POLICY "technician_own_warehouse" ON technician_warehouse_stock
    FOR ALL TO authenticated
    USING (
        warehouse_id IN (
            SELECT id FROM technician_warehouses 
            WHERE technician_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role IN ('admin', 'manager', 'global_admin')
        )
    );

-- Técnicos pueden ver servicios asignados
CREATE POLICY "technician_assigned_services" ON scheduled_services
    FOR SELECT TO authenticated
    USING (
        technician_id = auth.uid() OR
        company_id IN (
            SELECT company_id FROM user_profiles 
            WHERE id = auth.uid()
        )
    );

-- =====================================================
-- COMENTARIOS
-- =====================================================

COMMENT ON TABLE technician_warehouses IS 'Bodega personal de cada técnico';
COMMENT ON TABLE technician_warehouse_stock IS 'Stock de productos en bodega de técnico';
COMMENT ON TABLE warehouse_transfers IS 'Transferencias entre bodega principal y técnicos';
COMMENT ON TABLE service_product_usage IS 'Productos usados en servicios (descuenta de bodega técnico)';

-- =====================================================
-- VERIFICACIÓN
-- =====================================================

SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN (
    'expense_categories', 'expenses', 'inventory_products', 
    'technician_warehouses', 'technician_warehouse_stock', 'warehouse_transfers',
    'product_purchases', 'inventory_movements', 'inventory_alerts',
    'clients', 'client_locations', 'client_location_devices',
    'client_location_contacts', 'client_service_agreements', 'client_documents',
    'service_types', 'scheduled_services', 'service_recurrence_config',
    'service_executions', 'device_inspections', 'service_product_usage'
)
ORDER BY tablename, policyname;
