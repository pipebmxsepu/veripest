"use client"

import { useRouter } from "next/navigation"
import { createBrowserClient } from "@supabase/ssr"
import Link from "next/link"
import { User, Mail, Phone, Building2, LogOut, ChevronLeft } from "lucide-react"

interface ProfileContentProps {
  name: string
  email: string
  phone: string
  company: string
}

export function ProfileContent({ name, email, phone, company }: ProfileContentProps) {
  const router = useRouter()

  const handleSignOut = async () => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )
    await supabase.auth.signOut()
    localStorage.removeItem("__techRole")
    router.push("/login")
  }

  const initials = name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()

  return (
    <div className="min-h-screen bg-[#f5f5f0] pb-20">
      <div className="max-w-lg mx-auto px-4 pt-6 space-y-4">
        {/* Back + title */}
        <div className="flex items-center gap-3">
          <Link href="/tecnico" className="p-2 -ml-2 rounded-lg hover:bg-[#1b263b]/5 transition-colors">
            <ChevronLeft className="h-5 w-5 text-[#1b263b]" />
          </Link>
          <h1 className="text-[#1b263b] font-semibold text-lg">Mi perfil</h1>
        </div>

        {/* Avatar + name */}
        <div className="flex flex-col items-center gap-3">
          <div className="w-20 h-20 rounded-full bg-[#1b263b] flex items-center justify-center">
            <span className="text-white text-2xl font-bold">{initials || "?"}</span>
          </div>
          <div className="text-center">
            <h1 className="text-[#1b263b] font-semibold text-lg">{name || "Técnico"}</h1>
            <p className="text-[#1b263b]/50 text-sm">{company || "Sin empresa"}</p>
          </div>
        </div>

        {/* Info cards */}
        <div className="bg-white rounded-2xl shadow-sm divide-y divide-[#1b263b]/5">
          <ProfileRow icon={<User className="h-5 w-5" />} label="Nombre" value={name} />
          <ProfileRow icon={<Mail className="h-5 w-5" />} label="Email" value={email} />
          <ProfileRow icon={<Phone className="h-5 w-5" />} label="Teléfono" value={phone || "No registrado"} />
          <ProfileRow icon={<Building2 className="h-5 w-5" />} label="Empresa" value={company || "No registrada"} />
        </div>

        {/* Sign out */}
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full bg-white rounded-2xl px-4 py-4 flex items-center gap-3 shadow-sm active:scale-[0.98] transition-transform text-red-500"
        >
          <LogOut className="h-5 w-5" />
          <span className="font-semibold text-sm">Cerrar sesión</span>
        </button>
      </div>
    </div>
  )
}

function ProfileRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className="text-[#1b263b]/30">{icon}</span>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] text-[#1b263b]/40 uppercase tracking-wider">{label}</p>
        <p className="text-sm text-[#1b263b] font-medium truncate">{value}</p>
      </div>
    </div>
  )
}
