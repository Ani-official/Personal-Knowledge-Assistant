"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"

const faqs = [
  {
    question: "How is this different from a normal chatbot?",
    answer:
      "It searches your documents first and asks the AI model to answer only from the passages it finds. You see those passages with the answer. AI can still make mistakes, so check the evidence for anything important.",
  },
  {
    question: "What document formats are supported?",
    answer:
      "PDF, plain text (.txt), Markdown (.md), and HTML files up to 10 MB. Scanned or image-only PDFs aren't supported, because they contain no readable text.",
  },
  {
    question: "Can I ask follow-up questions?",
    answer:
      "Yes, in the same chat. Each question is answered on its own from your documents, so include the details that matter rather than relying on earlier messages.",
  },
  {
    question: "Do I need my own API key?",
    answer:
      "No. You can start without one, and link your own OpenRouter key if you want to use your own limits.",
  },
  {
    question: "Where does my document text go?",
    answer:
      "We store the extracted text, not the original file. To index and answer, text is sent to Jina AI, and the passages relevant to your question go to the AI model through OpenRouter. The privacy page has the details.",
  },
]

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section id="faq" className="px-4 py-24 sm:px-6">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="premium-panel rounded-[2rem] p-8 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-muted-foreground">FAQ</p>
          <h2 className="mt-4 text-balance font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Questions worth asking before you upload.
          </h2>
          <p className="mt-5 max-w-md text-lg leading-8 text-muted-foreground">
            What it does, what it doesn't, and where your text goes.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, i) => {
            const isOpen = openIndex === i

            return (
              <div
                key={faq.question}
                className={cn(
                  "premium-panel overflow-hidden rounded-[1.5rem] transition-[border-color] duration-200",
                  isOpen ? "border-primary/30" : "border-border/60"
                )}
              >
                <h3>
                <button
                  id={`faq-question-${i}`}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${i}`}
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="text-sm font-semibold sm:text-base">{faq.question}</span>
                  <ChevronDown
                    className={cn(
                      "size-4 flex-shrink-0 text-muted-foreground transition-transform duration-200",
                      isOpen && "rotate-180 text-primary"
                    )}
                  />
                </button>
                </h3>
                {/* Grid rows animate to the answer's real height, so none is cut off. */}
                <div
                  id={`faq-answer-${i}`}
                  role="region"
                  aria-labelledby={`faq-question-${i}`}
                  className={cn(
                    "grid transition-[grid-template-rows,visibility] duration-200 ease-out motion-reduce:transition-none",
                    isOpen ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="border-t border-border/40 px-6 pb-6 pt-4 text-sm leading-7 text-muted-foreground">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
