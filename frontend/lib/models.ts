const STORAGE_KEY = "selected-model"

/**
 * OpenRouter's own router, which picks an available free model for each
 * question. A single model as the default stops working when it is retired.
 */
export const DEFAULT_MODEL = "openrouter/free"

export type Model = { id: string; name: string }

type OpenRouterModel = Model & {
  architecture?: { output_modalities?: string[] }
  supported_parameters?: string[]
}

/** The model the user last chose, whether or not it is still offered. */
export const getSavedModel = () =>
  typeof window === "undefined" ? null : localStorage.getItem(STORAGE_KEY)

export const saveModel = (id: string) => localStorage.setItem(STORAGE_KEY, id)

/** Free models that can write an answer, with the default first. */
export function toFreeModels(models: OpenRouterModel[]): Model[] {
  const free = models
    .filter(
      ({ id, architecture, supported_parameters }) =>
        id.endsWith(":free") &&
        (architecture?.output_modalities ?? ["text"]).includes("text") &&
        // Models that only return tool calls or scores have no temperature.
        (supported_parameters ?? ["temperature"]).includes("temperature")
    )
    .map(({ id, name }) => ({ id, name: name.replace(/\s*\(free\)$/i, "") }))
  return [{ id: DEFAULT_MODEL, name: "Automatic (free)" }, ...free]
}
