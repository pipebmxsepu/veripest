-- Verificar políticas RLS en technician_warehouses
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies 
WHERE tablename = 'technician_warehouses';

-- Verificar políticas RLS en technician_warehouse_stock
SELECT 
    policyname,
    cmd,
    qual
FROM pg_policies 
WHERE tablename = 'technician_warehouse_stock';