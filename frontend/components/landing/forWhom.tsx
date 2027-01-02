const audience = [
  {
    title: "Research and study",
    body: "Question lecture notes, readings, and long PDFs, and find the page to quote.",
    example: "What does the author conclude about sample size?",
  },
  {
    title: "Client and internal work",
    body: "Get to the clause or figure that matters in proposals, policies, and reports.",
    example: "What notice period does the policy require?",
  },
  {
    title: "Personal archives",
    body: "Turn saved files into something you can ask, instead of a folder you rarely open.",
    example: "Which of my notes mention backup schedules?",
  },
]

export default function WhoIsItForSection() {
  return (
    <section id="audience" className="scroll-mt-18 border-t border-border bg-muted/40 px-5 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <h2 className="text-balance font-display text-3xl font-semibold tracking-tight sm:text-5xl">
          For people who work from dense documents.
        </h2>

        <div className="divide-y divide-border border-y border-border">
          {audience.map(({ title, body, example }) => (
            <div key={title} className="py-6">
              <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 leading-7 text-muted-foreground">{body}</p>
              <p className="mt-3 font-display text-lg italic leading-7">&ldquo;{example}&rdquo;</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
