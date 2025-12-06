import { Button } from "@/components/ui/button"
import type React from "react"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

export default async function TechnicianLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient() // Sin pasar cookies

  const {
    data: { user },
  } = await supabase.auth.getUser()

  console.log("TechnicianLayout: User object:", user ? user.id : "null")

  if (!user) {
    console.log("TechnicianLayout: No user found, redirecting to /login")
    redirect("/login")
  }

  // Verificar el rol del usuario para asegurar que solo los técnicos accedan aquí
  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  console.log("TechnicianLayout: Profile data:", profile)
  console.log("TechnicianLayout: Profile error:", profileError)

  if (profileError || !profile || profile.role !== "technician") {
    console.error("Unauthorized access to technician area:", profileError)
    console.log("TechnicianLayout: User is not technician, redirecting to /dashboard")
    redirect("/dashboard?message=Unauthorized access")
  }

  console.log("TechnicianLayout: User is technician, showing content")
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 w-full border-b bg-background">
        <div className="container flex h-16 items-center justify-between px-4 md:px-6">
          <a className="flex items-center gap-2 font-semibold" href="#">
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
