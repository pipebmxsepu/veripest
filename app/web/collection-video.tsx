"use client"

import { useEffect, useRef } from "react"
import styles from "./web.module.css"

export function CollectionVideo() {
  const player = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = player.current
    if (!video) return

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || preference.matches) return
      observer.disconnect()
      void video.play().catch(() => {
        // The native controls allow playback when the browser blocks autoplay.
      })
    }, { threshold: 0.45 })
    const updatePreference = () => {
      if (preference.matches) video.pause()
    }

    observer.observe(video)
    preference.addEventListener("change", updatePreference)
    return () => {
      observer.disconnect()
      preference.removeEventListener("change", updatePreference)
    }
  }, [])

  return (
    <figure className={styles.videoFigure}>
      <video
        ref={player}
        width={840}
        height={600}
        poster="/videos/veripest-cobranza-poster.webp"
        preload="none"
        muted
        loop
        playsInline
        controls
        aria-label="Demostración en veinte segundos de un abono parcial en VeriPest"
      >
        <source src="/videos/veripest-cobranza.webm" type="video/webm" />
        <a href="/videos/veripest-cobranza.webm">Ver video del abono parcial</a>
      </video>
      <figcaption>Una visita, una factura de $80.000 y un abono de $50.000. El saldo queda en $30.000.</figcaption>
    </figure>
  )
}
