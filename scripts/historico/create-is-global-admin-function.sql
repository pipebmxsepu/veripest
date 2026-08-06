-- =====================================================
-- CREAR FUNCIÓN is_global_admin()
-- =====================================================

-- Eliminar función si existe
DROP FUNCTION IF EXISTS is_global_admin();

-- Crear función para verificar si el usuario es global_admin
-- Usa SECURITY DEFINER para evitar recursión infinita en RLS
CREATE OR REPLACE FUNCTION is_global_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM user_profiles 
        WHERE id = auth.uid() 
        AND role = 'global_admin'
    );
END;
$$;

-- Verificar que la función se creó correctamente
SELECT 'Función is_global_admin() creada correctamente' as status;

-- Probar la función
SELECT is_global_admin() as soy_global_admin;
