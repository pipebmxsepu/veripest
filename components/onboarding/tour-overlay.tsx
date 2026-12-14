"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { TourStep } from "./tour-types"

interface TourOverlayProps {
  step: TourStep
  stepIndex: number
  totalSteps: number
  onNext: () => void
  onBack: () => void
  onSkip: () => void
  navigating: boolean
}

const SPOTLIGHT_PADDING = 8
const CARD_GAP = 16
const CARD_WIDTH = 340
const VIEWPORT_MARGIN = 16

export function TourOverlay({ step, stepIndex, totalSteps, onNext, onBack, onSkip, navigating }: TourOverlayProps) {
  const [mounted, setMounted] = useState(false)
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null)
  const [cardPos, setCardPos] = useState<{ top: number; left: number } | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!mounted) return
    const previous = document.activeElement
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
    }
  }, [mounted])

  useEffect(() => {
    if (mounted) cardRef.current?.focus({ preventScroll: true })
  }, [mounted, step.id])

  // Evita que el fondo se desplace mientras el tour esta activo.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [])

  // Localiza el elemento resaltado y recalcula su posicion si la ventana
  // cambia de tamaño. Cuando el paso navega a otro modulo (step.route), el
  // elemento no existe todavia en el primer render tras la navegacion --
  // se observa el DOM con MutationObserver hasta que aparece (o hasta que
  // cambie el paso). Se usa MutationObserver en vez de requestAnimationFrame
  // porque rAF se pausa por completo en pestañas en segundo plano; si el
  // usuario cambia de pestaña justo cuando el tour navega, un polling
  // basado en rAF se queda esperando un frame que nunca llega.
  useLayoutEffect(() => {
    if (!step.target) {
      setTargetRect(null)
      return
    }
    const tryFind = () => {
      const el = document.querySelector(`[data-tour="${step.target}"]`)
      if (el) setTargetRect(el.getBoundingClientRect())
      return el
    }
    if (navigating) {
      setTargetRect(null)
      return
    }
    const initialTarget = tryFind()

    if (!initialTarget) setTargetRect(null)
    const observer = new MutationObserver(() => {
      if (tryFind()) observer.disconnect()
    })
    if (!initialTarget) observer.observe(document.body, { childList: true, subtree: true })

    const onResize = () => {
      const el = document.querySelector(`[data-tour="${step.target}"]`)
      if (el) setTargetRect(el.getBoundingClientRect())
    }
    window.addEventListener("resize", onResize)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", onResize)
    }
  }, [step.target, navigating])

  // Posiciona la tarjeta del paso relativa al elemento resaltado, con
  // fallback a "abajo" si no cabe en el placement pedido, y siempre
  // acotada dentro del viewport para que nunca quede cortada.
  useLayoutEffect(() => {
    const cardHeight = cardRef.current?.offsetHeight ?? 220
    const vw = window.innerWidth
    const vh = window.innerHeight

    if (!targetRect || vw < 640) {
      setCardPos(null)
      return
    }

    const placement = step.placement || "right"
    let top = 0
    let left = 0

    if (placement === "right") {
      left = targetRect.right + CARD_GAP
      top = targetRect.top + targetRect.height / 2 - cardHeight / 2
      if (left + CARD_WIDTH > vw - VIEWPORT_MARGIN) {
        left = targetRect.left + targetRect.width / 2 - CARD_WIDTH / 2
        top = targetRect.bottom + CARD_GAP
      }
    } else if (placement === "left") {
      left = targetRect.left - CARD_GAP - CARD_WIDTH
      top = targetRect.top + targetRect.height / 2 - cardHeight / 2
      if (left < VIEWPORT_MARGIN) {
        left = targetRect.left + targetRect.width / 2 - CARD_WIDTH / 2
        top = targetRect.bottom + CARD_GAP
      }
    } else if (placement === "top") {
      left = targetRect.left + targetRect.width / 2 - CARD_WIDTH / 2
      top = targetRect.top - CARD_GAP - cardHeight
    } else {
      left = targetRect.left + targetRect.width / 2 - CARD_WIDTH / 2
      top = targetRect.bottom + CARD_GAP
    }

    left = Math.min(Math.max(left, VIEWPORT_MARGIN), vw - CARD_WIDTH - VIEWPORT_MARGIN)
    top = Math.min(Math.max(top, VIEWPORT_MARGIN), vh - cardHeight - VIEWPORT_MARGIN)

    setCardPos({ top, left })
  }, [targetRect, step.placement])

  if (!mounted) return null

  const isLast = stepIndex === totalSteps - 1
  // El paso pide resaltar un elemento pero todavia no aparecio en el DOM --
  // normalmente porque estamos a mitad de una navegacion a otro modulo. Sin
  // esta señal la tarjeta se queda centrada y muda mientras carga, lo que se
  // siente como que el tour se cortó en vez de que sigue trabajando.
  const isWaitingForTarget = navigating

  return createPortal(
    <div
      className="fixed inset-0 z-[200]"
      role="dialog"
      aria-modal="true"
      aria-label={step.title}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault()
          onSkip()
        }
        if (event.key !== "Tab") return
        const card = cardRef.current
        const controls = [...(card?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? [])]
        if (!controls.length) return
        const active = document.activeElement
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (active === card || (event.shiftKey ? active === first : active === last)) {
          event.preventDefault()
          ;(event.shiftKey ? last : first).focus()
        }
      }}
    >
      {/* Fondo -- bloquea la interaccion con el resto de la app mientras el tour esta activo */}
      {!targetRect && <div className="absolute inset-0 bg-black/50" />}

      {/* Spotlight: recorte visual sobre el elemento resaltado via box-shadow gigante */}
      {targetRect && (
        <div
          className="fixed rounded-2xl motion-safe:transition-all duration-200 ease-out pointer-events-none"
          style={{
            top: targetRect.top - SPOTLIGHT_PADDING,
            left: targetRect.left - SPOTLIGHT_PADDING,
            width: targetRect.width + SPOTLIGHT_PADDING * 2,
            height: targetRect.height + SPOTLIGHT_PADDING * 2,
            boxShadow: "0 0 0 9999px rgba(15, 15, 23, 0.6)",
          }}
        />
      )}

      {/* Tarjeta del paso */}
      <div
        ref={cardRef}
        tabIndex={-1}
        className={`fixed max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border bg-background text-foreground shadow-2xl p-4 sm:p-6 motion-safe:transition-all duration-200 ease-out ${
          cardPos ? "" : "bottom-4 left-1/2 -translate-x-1/2 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2"
        }`}
        style={{
          width: `min(${CARD_WIDTH}px, calc(100vw - 2rem))`,
          ...(cardPos ? { top: cardPos.top, left: cardPos.left } : {}),
        }}
      >
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
          Paso {stepIndex + 1} de {totalSteps}
        </p>
        <h2 className="text-xl font-bold mb-2">{step.title}</h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-5">{step.content}</p>
        {isWaitingForTarget && (
          <div className="flex items-center gap-2 -mt-3 mb-5 text-xs text-gray-400">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-gray-300 border-t-[#2c3e50]" />
            Cargando módulo…
          </div>
        )}

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onSkip}
            className="min-h-11 px-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Cerrar guía
          </button>
          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={onBack}
                className="min-h-11 px-3 text-sm font-medium border rounded-full hover:bg-muted transition-colors"
              >
                Atrás
              </button>
            )}
            <button
              type="button"
              onClick={onNext}
              className="min-h-11 px-3 text-sm font-medium text-primary-foreground bg-primary rounded-full hover:bg-primary/90 transition-colors"
            >
              {isLast ? "Finalizar" : "Siguiente"}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 mt-4">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === stepIndex ? "w-5 bg-[#2c3e50]" : "w-1.5 bg-gray-200"
              }`}
            />
          ))}
        </div>
      </div>
    </div>,
    document.body,
  )
}
