-- =====================================================
-- SISTEMA OPERATIVO PARA EMPRESAS DE CONTROL DE PLAGAS
-- =====================================================

-- Tabla de clientes de cada empresa
CREATE TABLE IF NOT EXISTS clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  
  -- Información básica del cliente
  business_name VARCHAR(255) NOT NULL,
  legal_representative VARCHAR(255),
  rut VARCHAR(20) UNIQUE NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(50),
  
  -- Dirección
  address TEXT NOT NULL,
  city VARCHAR(100),
  region VARCHAR(100),
  
  -- Información comercial
  monthly_value DECIMAL(10,2) DEFAULT 0, -- Valor objetivo mensual
  service_frequency INTEGER DEFAULT 30, -- Días entre servicios
  
  -- Servicios que tiene el cliente
  has_rodent_control BOOLEAN DEFAULT false,
  rodent_units_interior INTEGER DEFAULT 0,
  rodent_units_exterior INTEGER DEFAULT 0,
  
  has_disinfection BOOLEAN DEFAULT false,
  disinfection_type VARCHAR(50), -- 'TUV' o 'liquid'
  
  has_sanitization BOOLEAN DEFAULT false,
  sanitization_areas TEXT[], -- Array de áreas
  
  -- Estado y fechas
  status VARCHAR(20) DEFAULT 'active', -- active, inactive, suspended
  next_service_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de propuestas
CREATE TABLE IF NOT EXISTS proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  
  -- Información del prospecto
  prospect_name VARCHAR(255) NOT NULL,
  prospect_rut VARCHAR(20) NOT NULL,
  prospect_email VARCHAR(255),
  prospect_phone VARCHAR(50),
  prospect_address TEXT,
  
  -- Detalles de la propuesta
  proposed_services TEXT NOT NULL,
  monthly_value DECIMAL(10,2) NOT NULL,
  service_frequency INTEGER DEFAULT 30,
  
  -- Estado de la propuesta
  status VARCHAR(20) DEFAULT 'pending', -- pending, accepted, rejected, expired
  valid_until DATE,
  
  -- Conversión a cliente
  converted_to_client_id UUID REFERENCES clients(id),
  converted_at TIMESTAMP WITH TIME ZONE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de técnicos por empresa
CREATE TABLE IF NOT EXISTS technicians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  
  -- Información personal
  full_name VARCHAR(255) NOT NULL,
  rut VARCHAR(20) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(50),
  
  -- Información profesional
  license_number VARCHAR(100), -- Número de licencia profesional
  vehicle_plate VARCHAR(20), -- Patente del vehículo
  signature_url TEXT, -- URL de la firma digitalizada
  
  -- Estado
  is_active BOOLEAN DEFAULT true,
  hire_date DATE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(company_id, rut)
);

-- Tabla de categorías de productos
CREATE TABLE IF NOT EXISTS product_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  
  name VARCHAR(100) NOT NULL,
  description TEXT,
  is_chemical BOOLEAN DEFAULT false, -- Si es producto químico
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(company_id, name)
);

-- Tabla de productos/insumos
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES product_categories(id) ON DELETE CASCADE,
  
  -- Información del producto
  name VARCHAR(255) NOT NULL,
  description TEXT,
  brand VARCHAR(100),
  presentation VARCHAR(100), -- ej: "1L", "500ml", "1kg"
  
  -- Información química (si aplica)
  active_ingredient TEXT,
  concentration VARCHAR(50),
  toxicity_level VARCHAR(20), -- bajo, medio, alto
  
  -- Precios y stock
  unit_cost DECIMAL(10,2) DEFAULT 0,
  current_stock DECIMAL(10,3) DEFAULT 0, -- Permitir decimales para líquidos
  min_stock DECIMAL(10,3) DEFAULT 0,
  unit_measure VARCHAR(20) DEFAULT 'unidad', -- unidad, litro, kg, ml, etc.
  
  -- Estado
  is_active BOOLEAN DEFAULT true,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(company_id, name)
);

-- Tabla de inventario por técnico
CREATE TABLE IF NOT EXISTS technician_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  technician_id UUID NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  
  current_stock DECIMAL(10,3) DEFAULT 0,
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(technician_id, product_id)
);

-- Tabla de movimientos de inventario
CREATE TABLE IF NOT EXISTS inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  
  -- Tipo de movimiento
  movement_type VARCHAR(20) NOT NULL, -- 'purchase', 'transfer_to_tech', 'service_usage', 'adjustment'
  
  -- Origen y destino
  from_location VARCHAR(50) DEFAULT 'main_warehouse', -- 'main_warehouse', 'technician_X'
  to_location VARCHAR(50),
  technician_id UUID REFERENCES technicians(id),
  
  -- Cantidades
  quantity DECIMAL(10,3) NOT NULL,
  unit_cost DECIMAL(10,2) DEFAULT 0,
  total_cost DECIMAL(10,2) DEFAULT 0,
  
  -- Referencias
  reference_type VARCHAR(50), -- 'expense', 'work_order', 'transfer'
  reference_id UUID,
  
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID REFERENCES user_profiles(id)
);

-- Tabla de órdenes de trabajo
CREATE TABLE IF NOT EXISTS work_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  technician_id UUID NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
  
  -- Información de la orden
  order_number VARCHAR(50) NOT NULL, -- Número correlativo
  scheduled_date DATE NOT NULL,
  scheduled_time TIME,
  
  -- Servicios a realizar
  services_to_perform TEXT[] NOT NULL, -- Array de servicios
  estimated_duration INTEGER DEFAULT 120, -- Minutos estimados
  
  -- Estado de la orden
  status VARCHAR(20) DEFAULT 'scheduled', -- scheduled, in_progress, completed, validated, cancelled
  
  -- Información del servicio realizado (llenado por técnico)
  service_started_at TIMESTAMP WITH TIME ZONE,
  service_completed_at TIMESTAMP WITH TIME ZONE,
  
  -- Datos del cliente recopilados en terreno
  client_representative_name VARCHAR(255),
  client_representative_rut VARCHAR(20),
  client_signature_url TEXT,
  
  -- Observaciones y notas
  technician_notes TEXT,
  validation_notes TEXT,
  
  -- Información financiera
  service_amount DECIMAL(10,2) DEFAULT 0,
  is_paid BOOLEAN DEFAULT false,
  payment_date DATE,
  invoice_url TEXT, -- URL del PDF de la factura
  
  -- Certificado
  certificate_url TEXT, -- URL del certificado generado
  certificate_sent_at TIMESTAMP WITH TIME ZONE,
  
  -- Validación
  validated_by UUID REFERENCES user_profiles(id),
  validated_at TIMESTAMP WITH TIME ZONE,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  UNIQUE(company_id, order_number)
);

-- Tabla de detalles del servicio por unidad (para desratización)
CREATE TABLE IF NOT EXISTS service_unit_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
  
  -- Información de la unidad
  unit_number INTEGER NOT NULL,
  unit_location VARCHAR(100), -- interior/exterior
  unit_type VARCHAR(50), -- tipo de trampa/cebo
  
  -- Estado encontrado
  previous_condition VARCHAR(100),
  action_taken VARCHAR(100), -- cambio_tubo, cambio_cebo, limpieza, etc.
  
  -- Productos utilizados
  products_used JSONB, -- [{product_id, quantity, notes}]
  
  -- Estado final
  final_condition VARCHAR(100),
  observations TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de productos utilizados en servicios
CREATE TABLE IF NOT EXISTS service_product_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  
  quantity_used DECIMAL(10,3) NOT NULL,
  application_area VARCHAR(255), -- Dónde se aplicó
  application_purpose VARCHAR(255), -- Para qué se usó (virus, bacterias, etc.)
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de ingresos (servicios facturados)
CREATE TABLE IF NOT EXISTS service_income (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  work_order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  technician_id UUID NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
  
  -- Información financiera
  amount DECIMAL(10,2) NOT NULL,
  service_date DATE NOT NULL,
  
  -- Estado de pago
  payment_status VARCHAR(20) DEFAULT 'pending', -- pending, paid, overdue
  payment_date DATE,
  payment_method VARCHAR(50),
  
  -- Facturación
  invoice_number VARCHAR(100),
  invoice_url TEXT,
  
  -- Descripción
  description TEXT,
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de egresos (gastos de la empresa)
CREATE TABLE IF NOT EXISTS company_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  
  -- Información del gasto
  category VARCHAR(100) NOT NULL, -- productos_quimicos, combustible, mantenimiento, etc.
  description TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  expense_date DATE NOT NULL,
  
  -- Si es compra de productos químicos
  updates_inventory BOOLEAN DEFAULT false,
  
  -- Documentos de respaldo
  receipt_url TEXT, -- URL del PDF del comprobante
  
  -- Referencias
  supplier VARCHAR(255),
  invoice_number VARCHAR(100),
  
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID REFERENCES user_profiles(id)
);

-- =====================================================
-- ÍNDICES PARA OPTIMIZACIÓN
-- =====================================================

-- Índices para clients
CREATE INDEX IF NOT EXISTS idx_clients_company_id ON clients(company_id);
CREATE INDEX IF NOT EXISTS idx_clients_status ON clients(status);
CREATE INDEX IF NOT EXISTS idx_clients_next_service ON clients(next_service_date);
CREATE INDEX IF NOT EXISTS idx_clients_rut ON clients(rut);

-- Índices para work_orders
CREATE INDEX IF NOT EXISTS idx_work_orders_company_id ON work_orders(company_id);
CREATE INDEX IF NOT EXISTS idx_work_orders_client_id ON work_orders(client_id);
CREATE INDEX IF NOT EXISTS idx_work_orders_technician_id ON work_orders(technician_id);
CREATE INDEX IF NOT EXISTS idx_work_orders_status ON work_orders(status);
CREATE INDEX IF NOT EXISTS idx_work_orders_scheduled_date ON work_orders(scheduled_date);

-- Índices para products
CREATE INDEX IF NOT EXISTS idx_products_company_id ON products(company_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active);

-- Índices para inventory_movements
CREATE INDEX IF NOT EXISTS idx_inventory_movements_company_id ON inventory_movements(company_id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_product_id ON inventory_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_type ON inventory_movements(movement_type);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_date ON inventory_movements(created_at);

-- =====================================================
-- TRIGGERS PARA AUTOMATIZACIÓN
-- =====================================================

-- Función para actualizar next_service_date automáticamente
CREATE OR REPLACE FUNCTION update_client_next_service()
RETURNS TRIGGER AS $$
BEGIN
  -- Cuando se completa una orden, actualizar la próxima fecha de servicio
  IF NEW.status = 'validated' AND OLD.status != 'validated' THEN
    UPDATE clients 
    SET next_service_date = NEW.scheduled_date + INTERVAL '1 day' * service_frequency
    WHERE id = NEW.client_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para actualizar próxima fecha de servicio
CREATE TRIGGER trigger_update_next_service
  AFTER UPDATE ON work_orders
  FOR EACH ROW
  EXECUTE FUNCTION update_client_next_service();

-- Función para actualizar stock de productos
CREATE OR REPLACE FUNCTION update_product_stock()
RETURNS TRIGGER AS $$
BEGIN
  -- Actualizar stock principal
  IF NEW.movement_type = 'purchase' THEN
    UPDATE products 
    SET current_stock = current_stock + NEW.quantity
    WHERE id = NEW.product_id;
    
  ELSIF NEW.movement_type = 'transfer_to_tech' THEN
    -- Reducir del stock principal
    UPDATE products 
    SET current_stock = current_stock - NEW.quantity
    WHERE id = NEW.product_id;
    
    -- Aumentar en inventario del técnico
    INSERT INTO technician_inventory (technician_id, product_id, current_stock)
    VALUES (NEW.technician_id, NEW.product_id, NEW.quantity)
    ON CONFLICT (technician_id, product_id)
    DO UPDATE SET 
      current_stock = technician_inventory.current_stock + NEW.quantity,
      last_updated = NOW();
      
  ELSIF NEW.movement_type = 'service_usage' THEN
    -- Reducir del inventario del técnico
    UPDATE technician_inventory 
    SET current_stock = current_stock - NEW.quantity,
        last_updated = NOW()
    WHERE technician_id = NEW.technician_id AND product_id = NEW.product_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para actualizar stock automáticamente
CREATE TRIGGER trigger_update_stock
  AFTER INSERT ON inventory_movements
  FOR EACH ROW
  EXECUTE FUNCTION update_product_stock();

-- Función para crear ingreso automático cuando se valida una orden
CREATE OR REPLACE FUNCTION create_service_income()
RETURNS TRIGGER AS $$
BEGIN
  -- Cuando se valida una orden, crear el ingreso correspondiente
  IF NEW.status = 'validated' AND OLD.status != 'validated' AND NEW.service_amount > 0 THEN
    INSERT INTO service_income (
      company_id, work_order_id, client_id, technician_id,
      amount, service_date, payment_status, description
    ) VALUES (
      NEW.company_id, NEW.id, NEW.client_id, NEW.technician_id,
      NEW.service_amount, NEW.scheduled_date,
      CASE WHEN NEW.is_paid THEN 'paid' ELSE 'pending' END,
      'Servicio realizado - Orden #' || NEW.order_number
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para crear ingreso automático
CREATE TRIGGER trigger_create_service_income
  AFTER UPDATE ON work_orders
  FOR EACH ROW
  EXECUTE FUNCTION create_service_income();

-- =====================================================
-- POLÍTICAS RLS (Row Level Security)
-- =====================================================

-- Habilitar RLS en todas las tablas
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE technicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE technician_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_unit_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_product_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_income ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_expenses ENABLE ROW LEVEL SECURITY;

-- Políticas para global_admin (acceso total)
CREATE POLICY "Global admins can access all data" ON clients
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND role = 'global_admin'
    )
  );

-- Políticas para company_admin y technician (solo su empresa)
CREATE POLICY "Company users can access their company data" ON clients
  FOR ALL USING (
    company_id IN (
      SELECT company_id FROM user_profiles 
      WHERE id = auth.uid() AND company_id IS NOT NULL
    )
  );

-- Aplicar políticas similares a todas las tablas
DO $$
DECLARE
  table_name TEXT;
  tables TEXT[] := ARRAY[
    'proposals', 'technicians', 'product_categories', 'products', 
    'technician_inventory', 'inventory_movements', 'work_orders',
    'service_unit_details', 'service_product_usage', 'service_income', 'company_expenses'
  ];
BEGIN
  FOREACH table_name IN ARRAY tables
  LOOP
    -- Política para global_admin
    EXECUTE format('
      CREATE POLICY "Global admins can access all %I data" ON %I
        FOR ALL USING (
          EXISTS (
            SELECT 1 FROM user_profiles 
            WHERE id = auth.uid() AND role = ''global_admin''
          )
        )', table_name, table_name);
    
    -- Política para company users (si la tabla tiene company_id)
    IF table_name != 'technician_inventory' AND table_name != 'service_unit_details' AND table_name != 'service_product_usage' THEN
      EXECUTE format('
        CREATE POLICY "Company users can access their %I data" ON %I
          FOR ALL USING (
            company_id IN (
              SELECT company_id FROM user_profiles 
              WHERE id = auth.uid() AND company_id IS NOT NULL
            )
          )', table_name, table_name);
    END IF;
  END LOOP;
END $$;

-- Políticas especiales para tablas sin company_id directo
CREATE POLICY "Technicians can access their inventory" ON technician_inventory
  FOR ALL USING (
    technician_id IN (
      SELECT t.id FROM technicians t
      JOIN user_profiles up ON t.user_id = up.id
      WHERE up.id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM user_profiles up
      JOIN technicians t ON t.company_id = up.company_id
      WHERE up.id = auth.uid() AND t.id = technician_inventory.technician_id
    )
  );

CREATE POLICY "Users can access service details of their work orders" ON service_unit_details
  FOR ALL USING (
    work_order_id IN (
      SELECT wo.id FROM work_orders wo
      JOIN user_profiles up ON wo.company_id = up.company_id
      WHERE up.id = auth.uid()
    )
  );

CREATE POLICY "Users can access product usage of their work orders" ON service_product_usage
  FOR ALL USING (
    work_order_id IN (
      SELECT wo.id FROM work_orders wo
      JOIN user_profiles up ON wo.company_id = up.company_id
      WHERE up.id = auth.uid()
    )
  );
