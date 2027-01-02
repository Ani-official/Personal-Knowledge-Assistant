import {
  BookOpenCheck,
  BriefcaseBusiness,
  GraduationCap,
  SearchCheck,
  Shapes,
} from "lucide-react"

const audience = [
  {
    icon: GraduationCap,
    title: "Research and study",
    description:
      "Turn lecture notes, source readings, and long PDFs into something you can question, with answers from the material itself.",
    points: ["Summaries from assigned readings", "Fast revision before exams"],
    layout: "featured",
  },
  {
    icon: BriefcaseBusiness,
    title: "Client and internal work",
    description:
      "Question proposals, policies, and reports without skimming every page by hand.",
    points: ["Ask clause-specific questions", "Find the page that matters"],
    layout: "compact",
  },
  {
    icon: BookOpenCheck,
    title: "Personal knowledge archives",
    description:
      "Turn saved files into an archive you can ask, instead of a folder you rarely open.",
    points: ["Search across every document", "Keep answers with their sources"],
    layout: "compact",
  },
]

export default function WhoIsItForSection() {
  const [featured, ...secondary] = audience
  const FeaturedIcon = featured.icon

  return (
    <section id="audience" className="px-4 py-24 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-5 lg:grid-cols-[0.88fr_1.12fr]">
          <div className="premium-panel rounded-[2rem] p-8 sm:p-10">
            <div className="flex size-14 items-center justify-center rounded-3xl bg-primary/10 text-primary">
              <Shapes className="size-6" />
            </div>
            <p className="mt-8 text-sm font-semibold uppercase tracking-[0.24em] text-muted-foreground">Use cases</p>
            <h2 className="mt-4 text-balance font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Designed for people who need trustworthy answers from dense documents.
            </h2>
            <p className="mt-5 max-w-lg text-lg leading-8 text-muted-foreground">
              Upload a file, ask a clear question, and get an answer that reflects what the document actually says.
            </p>

            <div className="mt-10 grid gap-3">
              {[
                "Ask one document, or all of them at once",
                "See the passages behind the answer",
                "Pick up saved chats where you left off",
              ].map((item) => (
                <div key={item} className="flex items-center gap-3 rounded-2xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
                  <SearchCheck className="size-4 text-primary" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-5">
            <div className="premium-panel rounded-[1.75rem] p-7 sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                <div className="max-w-xl">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-accent/30 text-accent-foreground">
                    <FeaturedIcon className="size-5" />
                  </div>
                  <h3 className="mt-6 text-2xl font-semibold tracking-tight sm:text-3xl">{featured.title}</h3>
                  <p className="mt-4 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base">
                    {featured.description}
                  </p>
                </div>
                <div className="grid gap-3 sm:min-w-60 sm:self-end sm:pb-1">
                  {featured.points.map((point) => (
                    <div key={point} className="rounded-2xl bg-muted/60 px-4 py-3 text-sm font-medium text-muted-foreground">
                      {point}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {secondary.map(({ icon: Icon, title, description, points }) => (
                <div
                  key={title}
                  className="premium-panel rounded-[1.75rem] p-7"
                >
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-accent/30 text-accent-foreground">
                    <Icon className="size-5" />
                  </div>
                  <h3 className="mt-6 text-xl font-semibold tracking-tight">{title}</h3>
                  <p className="mt-4 text-sm leading-7 text-muted-foreground">{description}</p>
                  <div className="mt-6 grid gap-2">
                    {points.map((point) => (
                      <div key={point} className="rounded-2xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
                        {point}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
