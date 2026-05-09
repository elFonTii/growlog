import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"

export default async function DashboardPage() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-2xl font-bold">Tus plantas</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Aún no agregaste plantas. (UI completa: Phase 2)
        </p>
      </section>
      <section className="space-y-2 text-sm">
        <p className="text-muted-foreground">Sesión: {user?.email}</p>
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="secondary">
            Cerrar sesión
          </Button>
        </form>
      </section>
    </div>
  )
}
