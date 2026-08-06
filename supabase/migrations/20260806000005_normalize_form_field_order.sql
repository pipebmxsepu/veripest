-- Renumera display_order para que el orden de los formularios sea determinista.
--
-- El problema: habia 9 colisiones de display_order. En Captura Viva, el numero 7
-- lo compartian tres campos de dos grupos distintos. La consulta ordena por
-- display_order sin criterio de desempate, asi que Postgres devolvia los empates
-- en orden arbitrario, y podia cambiar entre consultas.
--
-- Efecto secundario que no era obvio: renderGroupedFields() arma los grupos
-- recorriendo los campos en el orden en que llegan y luego los recorre con
-- Object.entries(), o sea en orden de insercion. Asi que el orden de las
-- SECCIONES (INSPECCION, CAPTURA, MANTENIMIENTO, ESTADO FINAL) tambien dependia
-- de que campo llegaba primero.
--
-- Por eso la logica de secciones nunca cuadraba: se arreglaba el render, se veia
-- bien, y volvia a descolocarse. El problema estaba en los datos.
--
-- El orden canonico de grupos de abajo respeta el que ya tienen todos los tipos
-- donde no habia ambiguedad (Caja Cebadora, Tubo Cebadero, Equipo TUV, Trampa de
-- Golpe) y el que se ve en la app para Captura Viva.

WITH orden_grupo AS (
  SELECT * FROM (VALUES
    ('presencia',     1),
    ('inspeccion',    2),
    ('saturacion',    3),
    ('conteo',        4),
    ('captura',       5),
    ('lamina',        6),
    ('cebo',          7),
    ('mantenimiento', 8),
    ('cierre',        9)
  ) AS t(grupo, rango)
),
renumerado AS (
  SELECT f.id,
         ROW_NUMBER() OVER (
           PARTITION BY f.device_type_id
           ORDER BY COALESCE(g.rango, 99),      -- grupos en orden canonico
                    f.display_order,             -- respeta el orden previo dentro del grupo
                    f.field_name                 -- desempate estable
         ) AS nuevo_orden
  FROM device_type_custom_fields f
  LEFT JOIN orden_grupo g ON g.grupo = LOWER(COALESCE(f.display_group, ''))
)
UPDATE device_type_custom_fields f
   SET display_order = r.nuevo_orden
  FROM renumerado r
 WHERE f.id = r.id AND f.display_order IS DISTINCT FROM r.nuevo_orden;

-- Impide que vuelvan a repetirse dentro de un mismo tipo de dispositivo.
CREATE UNIQUE INDEX IF NOT EXISTS device_type_custom_fields_type_order_key
  ON public.device_type_custom_fields (device_type_id, display_order);
