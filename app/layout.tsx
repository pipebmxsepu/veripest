import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toaster"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  // Requerido para que las URLs relativas de openGraph/twitter (og-image.png)
  // se resuelvan como absolutas -- WhatsApp/Slack/etc. no siguen URLs
  // relativas al generar la vista previa de un link.
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://veripest-2026.vercel.app"),
  title: "VeriPest - Sistema de Control de Plagas",
  description: "Sistema integral para empresas de control de plagas",
  openGraph: {
    title: "VeriPest - Sistema de Control de Plagas",
    description: "Sistema integral para empresas de control de plagas",
    images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: "VeriPest" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "VeriPest - Sistema de Control de Plagas",
    description: "Sistema integral para empresas de control de plagas",
    images: ["/images/og-image.png"],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/icon-light-32x32.png" type="image/png" media="(prefers-color-scheme: light)" />
        <link rel="icon" href="/icon-dark-32x32.png" type="image/png" media="(prefers-color-scheme: dark)" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
      </head>
      <body className={inter.className}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
