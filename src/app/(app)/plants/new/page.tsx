import { PlantForm } from "@/components/plants/plant-form"
import { createPlant } from "@/app/(app)/plants/_actions"

export default function NewPlantPage() {
  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-bold">Nueva planta</h2>
        <p className="text-sm text-muted-foreground">Registrá una planta nueva en tu cultivo.</p>
      </header>
      <PlantForm mode="create" action={createPlant} />
    </div>
  )
}
