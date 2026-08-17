export interface TourStep {
  id: string
  title: string
  content: string
  /** Valor del atributo data-tour del elemento a resaltar. Si no hay target, el paso se muestra centrado (ej. bienvenida). */
  target?: string
  placement?: "top" | "bottom" | "left" | "right"
}
