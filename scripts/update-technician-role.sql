-- Script para actualizar el rol de un técnico

-- 1. Primero verifica el rol actual del usuario
SELECT 
  u.id,
  u.email,
  u.role,
  t.name as technician_name
FROM users u
LEFT JOIN technicians t ON t.user_id = u.id
WHERE u.email = 'gonzalo@ecosanplagas.cl';

-- 2. Si el usuario tiene rol 'company_admin' pero es un técnico, actualiza el rol
UPDATE users
SET role = 'technician'
WHERE email = 'gonzalo@ecosanplagas.cl'
AND EXISTS (
  SELECT 1 FROM technicians 
  WHERE technicians.user_id = users.id
);

-- 3. Verifica que el cambio se aplicó correctamente
SELECT 
  u.id,
  u.email,
  u.role,
  t.name as technician_name
FROM users u
LEFT JOIN technicians t ON t.user_id = u.id
WHERE u.email = 'gonzalo@ecosanplagas.cl';
