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
    <section id="faq" className="scroll-mt-18 border-t border-border px-5 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <h2 className="text-balance font-display text-3xl font-semibold tracking-tight sm:text-5xl">
          Questions worth asking before you upload.
        </h2>

        <div className="divide-y divide-border border-y border-border">
          {faqs.map((faq, i) => {
            const isOpen = openIndex === i

            return (
              <div key={faq.question}>
                <h3>
                  <button
                    id={`faq-question-${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${i}`}
                    onClick={() => setOpenIndex(isOpen ? null : i)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="font-medium">{faq.question}</span>
                    <ChevronDown
                      className={cn(
                        "size-4 flex-shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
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
                    <p className="max-w-[65ch] pb-6 leading-7 text-muted-foreground">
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
