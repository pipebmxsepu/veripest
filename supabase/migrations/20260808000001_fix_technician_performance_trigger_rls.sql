-- Bug critico encontrado investigando por que "Validar" no completaba
-- ningun servicio: al marcar scheduled_services.status = 'completed', el
-- trigger trigger_update_technician_performance dispara
-- update_technician_performance_metrics(), que hace un INSERT/UPDATE en
-- technician_performance. Esa tabla tiene RLS activado con una sola
-- politica (SELECT) -- ninguna politica de INSERT/UPDATE para nadie. La
-- funcion del trigger corre con los permisos de quien hizo el UPDATE (el
-- supervisor/tecnico que completa el servicio), no con permisos elevados,
-- asi que el INSERT siempre violaba RLS. Como el trigger corre dentro de la
-- misma transaccion que el UPDATE que lo disparo, todo el UPDATE fallaba y
-- se revertia -- scheduled_services.status nunca llegaba a "completed".
--
-- technician_performance es una tabla de metricas mantenida solo por este
-- trigger, ningun usuario deberia escribirla directamente. SECURITY
-- DEFINER es el arreglo correcto: la funcion corre con los permisos de su
-- dueño (bypassa RLS para su propia escritura interna), sin necesidad de
-- abrir una politica de escritura a usuarios finales.
ALTER FUNCTION public.update_technician_performance_metrics()
  SECURITY DEFINER
  SET search_path = public;
