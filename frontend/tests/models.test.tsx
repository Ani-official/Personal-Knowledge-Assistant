import { render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ModelSelector } from "@/components/dashboard/model-selector"
import { DEFAULT_MODEL, toFreeModels } from "@/lib/models"
import { jsonResponse } from "./helpers"

const model = (id: string, parameters = ["max_tokens", "temperature"], output = ["text"]) => ({
  id,
  name: `${id} (free)`,
  architecture: { output_modalities: output },
  supported_parameters: parameters,
})

const listed = [
  model("a/chat:free"),
  model("a/paid"),
  model("a/tools-only:free", ["tools", "tool_choice"]),
  model("a/images:free", ["temperature"], ["image"]),
]

describe("toFreeModels", () => {
  it("lists the default, then the free models that can write an answer", () => {
    expect(toFreeModels(listed)).toEqual([
      { id: DEFAULT_MODEL, name: "Automatic (free)" },
      { id: "a/chat:free", name: "a/chat:free" },
    ])
  })
})

describe("ModelSelector", () => {
  const load = async () => {
    const fetch = vi.fn(async () => jsonResponse(200, { data: listed }))
    vi.stubGlobal("fetch", fetch)
    const onChange = vi.fn()
    render(<ModelSelector value={localStorage.getItem("selected-model") ?? DEFAULT_MODEL} onChange={onChange} />)
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    return onChange
  }

  beforeEach(() => localStorage.clear())

  it("replaces a saved model that is no longer offered", async () => {
    localStorage.setItem("selected-model", "a/retired:free")
    const onChange = await load()
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(DEFAULT_MODEL))
  })

  it("keeps a saved model that is still offered", async () => {
    localStorage.setItem("selected-model", "a/chat:free")
    const onChange = await load()
    expect(await screen.findByRole("combobox", { name: "AI model" })).toHaveTextContent("a/chat:free")
    expect(onChange).not.toHaveBeenCalled()
  })

  it("starts on the default, without saving it as a choice", async () => {
    const onChange = await load()
    expect(screen.getByRole("combobox", { name: "AI model" })).toHaveTextContent("Automatic (free)")
    expect(onChange).not.toHaveBeenCalled()
    expect(localStorage.getItem("selected-model")).toBeNull()
  })
})
