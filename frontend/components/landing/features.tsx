import {
  MessagesSquare,
  FileSearch,
  Globe,
  Lock,
  Quote,
  UploadCloud,
} from "lucide-react"

const features = [
  {
    icon: UploadCloud,
    title: "Effortless ingestion",
    description:
      "Drop in a PDF, Markdown, text, or HTML file up to 10 MB. It is read and indexed for you.",
    eyebrow: "Ingest",
    className: "sm:col-span-2 lg:col-span-1",
  },
  {
    icon: FileSearch,
    title: "Retrieval before generation",
    description:
      "Your documents are searched first, and the answer is written from the passages that match. If nothing relevant is found, you are told so.",
    eyebrow: "Grounded",
    className: "sm:col-span-2 lg:col-span-2",
  },
  {
    icon: MessagesSquare,
    title: "Chats you can return to",
    description:
      "Every chat is saved with its evidence, so you can come back to an answer later and check it again.",
    eyebrow: "History",
    className: "sm:col-span-1 lg:col-span-1",
  },
  {
    icon: Lock,
    title: "Yours to remove",
    description:
      "Documents are tied to your account. Delete one and its stored text and search index go with it.",
    eyebrow: "Control",
    className: "sm:col-span-1 lg:col-span-1",
  },
  {
    icon: Quote,
    title: "Evidence beside the answer",
    description:
      "Open a cited passage and read it highlighted in the page it came from.",
    eyebrow: "Evidence",
    className: "sm:col-span-1 lg:col-span-1",
  },
  {
    icon: Globe,
    title: "Choose your model",
    description:
      "Pick from the free models on OpenRouter, or link your own key to use your own limits.",
    eyebrow: "Flexible",
    className: "sm:col-span-2 lg:col-span-1",
  },
]

export default function FeaturesSection() {
  return (
    <section id="features" className="px-4 py-24 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-14 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-balance font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              From a stack of files to an answer you can check.
            </h2>
          </div>
          <p className="max-w-xl text-pretty text-lg leading-8 text-muted-foreground">
            Upload your documents, ask a question, and read the passages behind the answer. No hunting through tabs.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, description, eyebrow, className }) => (
            <div
              key={title}
              className={`premium-panel relative overflow-hidden rounded-[1.75rem] p-6 ${className}`}
            >
              <div className="mb-10 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Icon className="size-5" />
              </div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">{eyebrow}</p>
              <h3 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">{title}</h3>
              <p className="mt-4 max-w-md text-sm leading-7 text-muted-foreground">{description}</p>

              {title === "Retrieval before generation" && (
                <div className="mt-8 grid gap-3 sm:grid-cols-3">
                  {[
                    { label: "Search", value: "Your documents" },
                    { label: "Rank", value: "Most relevant" },
                    { label: "Answer", value: "With evidence" },
                  ].map((item) => (
                    <div key={item.label} className="rounded-2xl bg-muted/60 p-4">
                      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{item.label}</p>
                      <p className="mt-2 text-sm font-semibold text-foreground">{item.value}</p>
                    </div>
                  ))}
                </div>
              )}

              {title === "Choose your model" && (
                <div className="mt-8 flex flex-wrap gap-2">
                  {["OpenRouter", "Free models", "Your own key"].map((item) => (
                    <span key={item} className="rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground">
                      {item}
                    </span>
                  ))}
                </div>
              )}

              {title === "Effortless ingestion" && (
                <div className="mt-8 flex flex-wrap gap-2">
                  {["PDF", "Markdown", "Text", "HTML"].map((item) => (
                    <span key={item} className="rounded-full bg-primary/8 px-3 py-1.5 text-xs font-semibold text-primary">
                      {item}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
