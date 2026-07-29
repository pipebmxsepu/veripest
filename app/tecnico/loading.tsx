export default function TechnicianLoading() {
  return (
    <div className="min-h-screen bg-[#f5f5f0] flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <img src="/logo-icon.svg" alt="VeriPest" className="h-16 w-16 animate-pulse" />
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#1b263b] border-t-transparent" />
      </div>
    </div>
  )
}
