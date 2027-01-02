const steps = [
  {
    title: "Upload",
    body: "Add a PDF, Markdown, text, or HTML file up to 10 MB. It is read and indexed for you.",
  },
  {
    title: "Ask",
    body: "Ask one document, or all of them at once. Your files are searched before the answer is written.",
  },
  {
    title: "Check",
    body: "Open a passage to read it highlighted on the page it came from. If nothing relevant is found, you are told so.",
  },
]

const details = [
  {
    title: "Chats you can return to",
    body: "Every chat is saved with its evidence, so you can come back and check an answer again.",
  },
  {
    title: "Yours to remove",
    body: "Delete a document and its stored text and search index go with it.",
  },
  {
    title: "Choose your model",
    body: "Pick from the free models on OpenRouter, or link your own key to use your own limits.",
  },
]

export default function FeaturesSection() {
  return (
    <section id="features" className="scroll-mt-18 border-t border-border px-5 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-2xl text-balance font-display text-3xl font-semibold tracking-tight sm:text-5xl">
          From a stack of files to an answer you can check.
        </h2>

        <ol className="mt-10 grid gap-8 sm:mt-14 md:grid-cols-3 md:gap-10">
          {steps.map(({ title, body }, index) => (
            <li key={title} className="flex gap-5 md:block">
              <span aria-hidden className="w-6 shrink-0 font-display text-3xl font-semibold leading-none text-primary">
                {index + 1}
              </span>
              <div className="md:mt-5">
                <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 leading-7 text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ol>

        <dl className="mt-12 grid gap-x-10 gap-y-6 border-t border-border pt-8 sm:mt-16 md:grid-cols-3">
          {details.map(({ title, body }) => (
            <div key={title}>
              <dt className="font-medium">{title}</dt>
              <dd className="mt-1.5 text-[15px] leading-7 text-muted-foreground">{body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
