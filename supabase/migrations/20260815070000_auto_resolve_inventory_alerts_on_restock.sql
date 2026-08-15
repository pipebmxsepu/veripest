-- check_low_stock() creaba una alerta cuando el stock cruzaba por debajo
-- del minimo, pero no tenia la logica simetrica para resolverla cuando el
-- stock se repone por encima del minimo -- la alerta (y el flag
-- low_stock_alert del producto) quedaban abiertos para siempre, mostrando
-- numeros de stock desactualizados (ej. "Mb72 sin stock (0 unit)" con el
-- producto ya en 200 unidades).
CREATE OR REPLACE FUNCTION public.check_low_stock()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW.main_warehouse_stock <= NEW.minimum_stock AND
       OLD.main_warehouse_stock > NEW.minimum_stock THEN

        INSERT INTO inventory_alerts (
            product_id, alert_type, alert_message, severity
        ) VALUES (
            NEW.id,
            CASE WHEN NEW.main_warehouse_stock <= 0 THEN 'out_of_stock' ELSE 'low_stock' END,
            'El producto ' || NEW.name || ' tiene stock bajo en bodega principal (' || NEW.main_warehouse_stock || ' ' || NEW.storage_unit || ')',
            CASE WHEN NEW.main_warehouse_stock <= 0 THEN 'critical' ELSE 'warning' END
        );

        UPDATE inventory_products
        SET low_stock_alert = true
        WHERE id = NEW.id;

    ELSIF NEW.main_warehouse_stock > NEW.minimum_stock AND
          OLD.main_warehouse_stock <= OLD.minimum_stock THEN

        UPDATE inventory_alerts
        SET is_resolved = true, resolved_at = now()
        WHERE product_id = NEW.id
          AND alert_type IN ('low_stock', 'out_of_stock')
          AND is_resolved = false;

        UPDATE inventory_products
        SET low_stock_alert = false
        WHERE id = NEW.id;
    END IF;

    RETURN NEW;
END;
$function$;

-- Correccion retroactiva: la alerta de Mb72 quedo abierta desde el 12-ago
-- pese a que el producto ya tiene 200 unidades en stock.
UPDATE inventory_alerts
SET is_resolved = true, resolved_at = now()
WHERE product_id = 'b30da5c4-4aad-455b-8bf5-bd5f9654ad69'
  AND is_resolved = false;

UPDATE inventory_products
SET low_stock_alert = false
WHERE id = 'b30da5c4-4aad-455b-8bf5-bd5f9654ad69';
