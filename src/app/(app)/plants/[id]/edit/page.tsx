import { notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { PlantForm, type PlantFormDefaults } from "@/components/plants/plant-form"
import { updatePlant } from "@/app/(app)/plants/_actions"

export default async function EditPlantPage({ params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: plant, error } = await supabase
    .from("plants")
    .select("id, name, genetic, pot_size, description, supplier, origin")
    .eq("id", params.id)
    .single()

  if (error || !plant) notFound()

  const defaults: PlantFormDefaults = {
    name: plant.name,
    genetic: plant.genetic,
    pot_size: plant.pot_size,
    origin: plant.origin as "seed" | "clone",
    description: plant.description ?? "",
    supplier: plant.supplier ?? "",
  }

  const boundUpdate = updatePlant.bind(null, plant.id)

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold">Editar planta</h2>
        <p className="text-sm text-muted-foreground">Modificá los datos básicos de {plant.name}.</p>
      </header>
      <PlantForm mode="edit" action={boundUpdate} defaultValues={defaults} />
    </div>
  )
}
