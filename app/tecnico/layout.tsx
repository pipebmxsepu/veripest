import type React from "react"
import TechnicianLayoutContent from "./layout-content"

export const metadata = {
  title: "VeriPest Técnico",
  description: "Portal operativo para técnicos",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "VeriPest Técnico",
  },
}

export const viewport = {
  themeColor: "#2c3e50",
}

export default function TechnicianLayout({ children }: { children: React.ReactNode }) {
  return <TechnicianLayoutContent>{children}</TechnicianLayoutContent>
}
