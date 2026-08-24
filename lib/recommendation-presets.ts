// Lista real de recomendaciones agrupadas por categoria, usada tanto en el
// resumen del tecnico (app/tecnico/service/[id]/components/service-summary-step.tsx)
// como en la edicion de ejecucion del admin, para que ambos ofrezcan las
// mismas opciones.
export const RECOMMENDATION_PRESETS: { category: string; label: string }[] = [
  // Limpieza
  { category: "Limpieza", label: "Mantener áreas limpias y sin residuos" },
  { category: "Limpieza", label: "Limpiar derrames de alimentos inmediatamente" },
  { category: "Limpieza", label: "Retirar basura y desechos diariamente" },
  { category: "Limpieza", label: "Realizar limpieza profunda de forma periódica" },
  // Orden
  { category: "Orden", label: "Almacenar alimentos en recipientes herméticos" },
  { category: "Orden", label: "Organizar almacenes elevando productos del piso" },
  { category: "Orden", label: "Mantener áreas de servicio despejadas" },
  // Contaminación cruzada
  { category: "Contaminación cruzada", label: "Separar alimentos de productos químicos" },
  { category: "Contaminación cruzada", label: "Usar superficies dedicadas para productos crudos" },
  { category: "Contaminación cruzada", label: "Mantener áreas de alimentos cerradas" },
  // Puntos de ingreso
  { category: "Puntos de ingreso", label: "Sellar puntos de ingreso (puertas, ventanas)" },
  { category: "Puntos de ingreso", label: "Instalar cortinas de aire en puertas de alto tránsito" },
  { category: "Puntos de ingreso", label: "Sellar grietas y fisuras en paredes y pisos" },
  // Estaciones
  { category: "Estaciones", label: "No bloquear estaciones" },
  { category: "Estaciones", label: "Revisar estaciones periódicamente" },
  { category: "Estaciones", label: "Señalizar ubicación de estaciones" },
  // Almacenamiento
  { category: "Almacenamiento", label: "Mantener productos químicos en área designada" },
  { category: "Almacenamiento", label: "Rotar inventario usando sistema PEPS" },
  // Infraestructura
  { category: "Infraestructura", label: "Reparar filtraciones y humedades" },
  { category: "Infraestructura", label: "Mantener buenas condiciones de drenajes" },
  { category: "Infraestructura", label: "Instalar mallas en ventanas y ventilaciones" },
  // Mantenimiento
  { category: "Mantenimiento", label: "Mantener equipos de limpieza en buen estado" },
  { category: "Mantenimiento", label: "Programar mantenimiento preventivo de equipos" },
  // Mascotas
  { category: "Mascotas", label: "Mantener mascotas alejadas de estaciones de control" },
  { category: "Mascotas", label: "Informar sobre presencia de mascotas en el área" },
  { category: "Mascotas", label: "Asegurar que las mascotas no accedan a cebos" },
  // Seguimiento
  { category: "Seguimiento", label: "Programar visita de seguimiento" },
  { category: "Seguimiento", label: "Reportar actividad inusual inmediatamente" },
]
