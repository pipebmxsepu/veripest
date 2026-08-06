-- Script para crear tipos de dispositivos de ejemplo
-- Ejecutar este script para poblar la base de datos con tipos comunes

-- Tipos de Desratización
INSERT INTO device_types (name, description, service_category, is_active)
VALUES
  ('Estación de Cebo', 'Estación fija para colocación de cebo rodenticida', 'desratizacion', true),
  ('Trampa Mecánica', 'Trampa de captura mecánica para roedores', 'desratizacion', true),
  ('Trampa de Pegamento', 'Trampa adhesiva para captura de roedores', 'desratizacion', true);

-- Tipos de Desinsectación
INSERT INTO device_types (name, description, service_category, is_active)
VALUES
  ('Trampa de Luz UV', 'Trampa eléctrica con luz ultravioleta para insectos voladores', 'desinsectacion', true),
  ('Estación de Gel', 'Punto de aplicación de gel insecticida', 'desinsectacion', true),
  ('Trampa de Feromonas', 'Trampa con atrayente de feromonas para insectos', 'desinsectacion', true),
  ('Nebulizador', 'Equipo para aplicación de insecticida en forma de niebla', 'desinsectacion', true);

-- Tipos de Control de Aves
INSERT INTO device_types (name, description, service_category, is_active)
VALUES
  ('Púas Anti-Aves', 'Sistema de púas para evitar posado de aves', 'control_aves', true),
  ('Red de Protección', 'Red para exclusión de aves en áreas específicas', 'control_aves', true),
  ('Repelente Sonoro', 'Dispositivo de emisión de sonidos para ahuyentar aves', 'control_aves', true);

-- Tipos de Higienizado
INSERT INTO device_types (name, description, service_category, is_active)
VALUES
  ('Dispensador de Jabón', 'Dispensador automático de jabón líquido', 'higienizado', true),
  ('Dispensador de Alcohol Gel', 'Dispensador de gel desinfectante para manos', 'higienizado', true),
  ('Dispensador de Papel', 'Dispensador de papel toalla o higiénico', 'higienizado', true);

-- Tipos de Sanitización
INSERT INTO device_types (name, description, service_category, is_active)
VALUES
  ('Nebulizador Sanitizante', 'Equipo para aplicación de sanitizante en forma de niebla', 'sanitizacion', true),
  ('Dispensador de Desinfectante', 'Dispensador de solución desinfectante', 'sanitizacion', true),
  ('Lámpara UV-C', 'Lámpara de luz ultravioleta para desinfección de superficies', 'sanitizacion', true);
