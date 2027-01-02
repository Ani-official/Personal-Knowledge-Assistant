import Footer from "@/components/landing/footer"
import Navbar from "@/components/landing/navbar"

export type LegalSection = { heading: string; body: React.ReactNode }

/** Shared layout for the Terms and Privacy pages. */
export default function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string
  updated: string
  intro: string
  sections: LegalSection[]
}) {
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-[68ch] px-5 py-16 sm:py-24">
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-4 text-sm text-muted-foreground">Last updated {updated}</p>
        <p className="mt-8 text-lg leading-8">{intro}</p>

        {sections.map(({ heading, body }) => (
          <section key={heading} className="mt-12">
            <h2 className="text-xl font-semibold tracking-tight">{heading}</h2>
            <div className="mt-3 space-y-4 leading-7 text-muted-foreground [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_li]:pl-1 [&_strong]:font-medium [&_strong]:text-foreground [&_ul]:ml-5 [&_ul]:list-disc [&_ul]:space-y-2">
              {body}
            </div>
          </section>
        ))}
      </main>
      <Footer />
    </>
  )
}
