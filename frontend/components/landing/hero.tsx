import Link from "next/link"

import EvidencePreview from "@/components/landing/evidence-preview"
import StartButton from "@/components/landing/start-button"
import { Button } from "@/components/ui/button"

export default function HeroSection() {
  return (
    <section className="px-5 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-16 lg:pt-20">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div>
          <h1 className="text-balance font-display text-[2.75rem] font-semibold leading-[1.06] tracking-tight sm:text-6xl">
            Answers that stay faithful to your files.
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-lg leading-8 text-muted-foreground">
            Upload PDFs, notes, and research, then ask in plain English. EvidentiaAI answers from your documents and shows
            you the passages it used, so you can check them yourself.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <StartButton className="h-12 rounded-full px-7 text-base has-[>svg]:px-6" />
            <Button asChild size="lg" variant="ghost" className="h-12 rounded-full px-6 text-base">
              <Link href="#features">See how it works</Link>
            </Button>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">Free for up to three documents. No API key needed.</p>
        </div>

        <EvidencePreview />
      </div>
    </section>
  )
}
