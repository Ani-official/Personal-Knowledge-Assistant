import { BrandMark } from "@/components/dashboard/brand-mark"
import { cn } from "@/lib/utils"

/**
 * The product in one picture: a question, its answer, and the page the answer
 * came from with the passage highlighted. Styled like the real chat and reader.
 */
export default function EvidencePreview({ className }: { className?: string }) {
  return (
    <figure
      aria-label="Example answer with its evidence"
      className={cn("overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-foreground/5", className)}
    >
      <div className="p-5 sm:p-7">
        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-[15px] leading-6 text-accent-foreground">
          Can I carry unused leave into next year?
        </p>
        <div className="mt-6 flex gap-3.5">
          <BrandMark className="size-7 drop-shadow-none" />
          <p className="min-w-0 pt-0.5 text-[15px] leading-7">
            Yes, up to <strong className="font-semibold">five days</strong>. You need to use them before 31&nbsp;March.
          </p>
        </div>
      </div>

      <div className="border-t border-border bg-muted/50 px-5 pt-5 sm:px-7">
        <p className="flex items-baseline justify-between gap-3 text-[13px]">
          <span className="font-medium">Employee handbook.pdf</span>
          <span className="text-muted-foreground">page 15</span>
        </p>
        {/* The sheet runs off the bottom edge: there is more of the page below. */}
        <div className="mt-3 rounded-t-lg border border-b-0 border-border bg-card px-5 pt-5 text-sm leading-7 shadow-sm sm:px-7">
          <p className="text-muted-foreground">Leave accrues monthly and is approved by your line manager.</p>
          <p className="mt-3">
            <mark className="evidence-sweep px-0.5">
              Up to five unused days may be carried into the following year, and must be used before 31&nbsp;March.
            </mark>
          </p>
          <p className="mt-3 h-12 overflow-hidden text-muted-foreground [mask-image:linear-gradient(to_bottom,black,transparent)]">
            Employees who join part-way through the year receive a proportional allowance, worked out from their start date.
          </p>
        </div>
      </div>
    </figure>
  )
}
