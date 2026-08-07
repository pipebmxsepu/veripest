-- Unifica las opciones de especie_capturada entre los tipos que capturan
-- roedores. Trampa de Golpe usaba nombres cientificos completos
-- ("Rata café (Rattus norvegicus)") mientras el resto usa solo el nombre
-- comun ("Rata café"). Es el mismo campo describiendo lo mismo, pero un
-- reporte que suma capturas por especie entre tipos de dispositivo contaba
-- mal: las capturas de Trampa de Golpe quedaban en strings distintos, fuera
-- del total.
--
-- Sin datos historicos que migrar (verificado: ninguna inspeccion de Trampa
-- de Golpe tiene especie_capturada guardada todavia).

UPDATE device_type_custom_fields f
   SET field_options = ARRAY['Rata café','Rata negra','Ratón','Laucha','Otro']
  FROM device_types dt
 WHERE dt.id = f.device_type_id
   AND dt.name = 'Trampa de Golpe'
   AND f.field_name = 'especie_capturada';
