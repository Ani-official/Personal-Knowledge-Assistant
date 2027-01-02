import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select"
import { useEffect, useState } from "react"
import { DEFAULT_MODEL, getSavedModel, saveModel, toFreeModels, type Model } from "@/lib/models"

export function ModelSelector({
  value,
  onChange,
}: {
  value: string
  onChange: (model: string) => void
}) {
  // Until the list arrives, offer the one model that needs no list.
  const [models, setModels] = useState<Model[]>(() => toFreeModels([]))

  useEffect(() => {
    let cancelled = false

    const fetchModels = async () => {
      try {
        const res = await fetch("https://openrouter.ai/api/v1/models")
        const available = toFreeModels((await res.json()).data)
        if (cancelled) return
        setModels(available)
        // A saved model may have been retired since. Use the default instead.
        const saved = getSavedModel()
        if (saved && !available.some(({ id }) => id === saved)) onChange(DEFAULT_MODEL)
      } catch (err) {
        console.error("Failed to fetch models:", err)
      }
    }

    void fetchModels()
    return () => {
      cancelled = true
    }
    // Only when it first appears; `onChange` is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleChange = (model: string) => {
    saveModel(model)
    onChange(model)
  }

  return (
    <Select value={value} onValueChange={handleChange}>
      <SelectTrigger aria-label="AI model" className="w-full truncate">
        <SelectValue placeholder="Select a model" />
      </SelectTrigger>
      <SelectContent>
        {models.map((model) => (
          <SelectItem key={model.id} value={model.id}>
            {model.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
