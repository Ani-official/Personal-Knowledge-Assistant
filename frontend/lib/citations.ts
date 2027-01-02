import type { Link, Nodes, PhrasingContent, Root } from "mdast"

/**
 * Citations in an answer: [P1], or several together as [P1, P3]. The "P" keeps
 * them apart from a document's own references, such as the [12] in a paper.
 * The server asks for this form in backend/app/services/rag.py.
 */
const CITATION = /\s*[[【]\s*P\d+(?:\s*[,;-]\s*P?\d+)*\s*[\]】]/gi
/** The start of a citation whose end has not arrived yet. */
const UNFINISHED = /\s*[[【]\s*(?:P[\dP,;\s-]*)?$/i

const numbersIn = (tag: string) => Array.from(tag.matchAll(/\d+/g), ([digits]) => Number(digits))

/** The numbers an answer cites, in the order they first appear. */
export function citedNumbers(text: string): number[] {
  return Array.from(new Set((text.match(CITATION) ?? []).flatMap(numbersIn)))
}

export function stripCitations(text: string): string {
  return text.replace(CITATION, "")
}

export function stripUnfinishedCitation(text: string): string {
  return text.replace(UNFINISHED, "")
}

/**
 * Split prose into text and <cite data-number> elements. Unknown numbers are
 * dropped. Each citation is kept on the same line as the word before it.
 */
function splitText(value: string, known: Set<number>): PhrasingContent[] {
  const nodes: PhrasingContent[] = []
  const addText = (text: string) => {
    if (text) nodes.push({ type: "text", value: text })
  }
  let end = 0
  for (const match of value.matchAll(CITATION)) {
    const before = value.slice(end, match.index)
    const cites = Array.from(new Set(numbersIn(match[0])))
      .filter((number) => known.has(number))
      .map((number) => element("cite", { dataNumber: number }))

    // Longer "words" are mostly URLs, which have to be able to wrap.
    const word = cites.length > 0 ? (before.match(/(?<!\S)\S{1,24}$/)?.[0] ?? "") : ""
    addText(before.slice(0, before.length - word.length))
    if (cites.length > 0) {
      nodes.push(element("span", { className: "whitespace-nowrap" }, [{ type: "text", value: word }, ...cites]))
    }
    end = match.index + match[0].length
  }
  addText(value.slice(end))
  return nodes
}

/** An HTML element in the Markdown tree, which has no node type of its own for it. */
function element(
  hName: string,
  hProperties: Record<string, string | number>,
  children: PhrasingContent[] = []
): PhrasingContent {
  return { type: "emphasis", children, data: { hName, hProperties } }
}

/** Remark plugin. Code is left alone: it is not in text nodes. */
export function remarkCitations({ known }: { known: Set<number> }) {
  const visit = (node: Nodes, insideLink = false) => {
    if (!("children" in node)) return
    const link = insideLink || node.type === "link"
    // A citation is a button, which can't sit inside a link.
    const allowed = link ? new Set<number>() : known
    const parent = node as Link
    parent.children = parent.children.flatMap((child) => {
      if (child.type === "text") return splitText(child.value, allowed) as Link["children"]
      visit(child, link)
      return [child]
    })
  }
  return (tree: Root) => visit(tree)
}
