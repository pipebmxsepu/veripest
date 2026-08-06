-- Actualizar coordenadas de sedes existentes según su ciudad
-- Ejecutar en el SQL Editor de Supabase

-- Rancagua
UPDATE client_locations 
SET latitude = -34.170, longitude = -70.744 
WHERE city = 'Rancagua' AND (latitude IS NULL OR longitude IS NULL);

-- Santiago Centro
UPDATE client_locations 
SET latitude = -33.4489, longitude = -70.6693 
WHERE city = 'Santiago' AND (latitude IS NULL OR longitude IS NULL);

-- Viña del Mar
UPDATE client_locations 
SET latitude = -33.0246, longitude = -71.5518 
WHERE city IN ('Viña del Mar', 'Viña') AND (latitude IS NULL OR longitude IS NULL);

-- Talca
UPDATE client_locations 
SET latitude = -35.4264, longitude = -71.6554 
WHERE city = 'Talca' AND (latitude IS NULL OR longitude IS NULL);

-- Concepción
UPDATE client_locations 
SET latitude = -36.8270, longitude = -73.0503 
WHERE city IN ('Concepción', 'Concepcion') AND (latitude IS NULL OR longitude IS NULL);

-- Valparaíso
UPDATE client_locations 
SET latitude = -33.0472, longitude = -71.6127 
WHERE city = 'Valparaíso' AND (latitude IS NULL OR longitude IS NULL);

-- Para cualquier otra sede sin coordenadas, asignar coordenadas por defecto de Rancagua
UPDATE client_locations 
SET latitude = -34.170, longitude = -70.744 
WHERE latitude IS NULL OR longitude IS NULL;

-- Verificar cuántas sedes tienen coordenadas
SELECT COUNT(*) AS sedes_con_coordenadas FROM client_locations WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
