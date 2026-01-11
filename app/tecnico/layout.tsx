import { Button } from "@/components/ui/button"
import type React from "react"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import Script from "next/script"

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

export default async function TechnicianLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (profileError || !profile) {
    redirect("/login")
  }

  if (profile.role !== "technician") {
    // Si es admin, enviarlo al dashboard
    if (profile.role === "company_admin") {
      redirect("/dashboard")
    }
    // Si es global admin, enviarlo al admin
    if (profile.role === "global_admin") {
      redirect("/admin")
    }
    // Otro rol no autorizado
    redirect("/login")
  }

  return (
    <>
      <Script id="register-sw" strategy="afterInteractive">
        {`
          if ('serviceWorker' in navigator) {
            window.addEventListener('load', function() {
              navigator.serviceWorker.register('/sw.js')
                .then(function(registration) {
                  console.log('[PWA] Service Worker registered:', registration.scope);
                })
                .catch(function(err) {
                  console.log('[PWA] Service Worker registration failed:', err);
                });
            });
          }
        `}
      </Script>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 w-full border-b bg-background">
          <div className="container flex h-16 items-center justify-between px-4 md:px-6">
            <a className="flex items-center gap-2 font-semibold" href="/">
              <WrenchIcon className="h-6 w-6" />
              <span className="sr-only">VeriPest Técnico</span>
              <span>VeriPest Técnico</span>
            </a>
            <form action="/auth/signout" method="post">
              <Button variant="ghost" type="submit">
                Cerrar Sesión
              </Button>
            </form>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </>
  )
}

function WrenchIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-2.53 2.53a1 1 0 0 0-1.4 0l-1.6-1.6a1 1 0 0 0 0-1.4l2.53-2.53a6 6 0 0 1 7.94-7.94Z" />
      <path d="M4.93 19.07l1.4-1.4" />
      <path d="M9.26 17.64l-1.4 1.4" />
      <path d="m6.6 15 4-4" />
    </svg>
  )
}
