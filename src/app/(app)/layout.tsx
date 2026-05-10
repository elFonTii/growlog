import { AppHeader } from "@/components/layout/app-header"
import { BottomNav } from "@/components/layout/bottom-nav"

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col">
      <AppHeader />
      <main className="flex-1 max-w-md w-full mx-auto px-4 pt-6 pb-28">{children}</main>
      <BottomNav />
    </div>
  )
}
