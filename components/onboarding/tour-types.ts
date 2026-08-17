export interface TourStep {
  id: string
  title: string
  content: string
  /** Valor del atributo data-tour del elemento a resaltar. Si no hay target, el paso se muestra centrado (ej. bienvenida). */
  target?: string
  placement?: "top" | "bottom" | "left" | "right"
  /** Ruta a la que el tour navega antes de mostrar este paso (si el usuario no esta ya ahi). Permite que el tour recorra modulos reales en vez de solo resaltar el menu. */
  route?: string
}
