import type { Metadata } from "next"
import Link from "next/link"

import LegalPage, { type LegalSection } from "@/components/landing/legal-page"

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms for using EvidentiaAI.",
  alternates: { canonical: "/terms" },
}

const sections: LegalSection[] = [
  {
    heading: "Your documents",
    body: (
      <>
        <p>Your documents remain yours. You give us permission to store and process them only so that the service can index them and answer your questions.</p>
        <p>Upload only documents you have the right to use and to share with the services listed on the <Link href="/privacy">privacy page</Link>.</p>
      </>
    ),
  },
  {
    heading: "Answers can be wrong",
    body: (
      <p>Answers are written by AI models. They can be incomplete or incorrect, even when evidence is shown. Check the source before relying on an answer. Nothing here is legal, medical, financial, or other professional advice.</p>
    ),
  },
  {
    heading: "Fair use",
    body: (
      <ul>
        <li>Don&apos;t use the service to break the law or to harm other people.</li>
        <li>Don&apos;t try to access other people&apos;s accounts or documents, or to disrupt the service.</li>
        <li>Don&apos;t work around upload or usage limits.</li>
      </ul>
    ),
  },
  {
    heading: "Your account and API key",
    body: (
      <p>Keep your sign-in details safe. If you link your own OpenRouter key, you are responsible for its usage and any charges from OpenRouter.</p>
    ),
  },
  {
    heading: "Availability",
    body: (
      <p>The service is provided as it is, without a guarantee that it will always be available or free of errors. Features and limits may change. Keep your own copy of anything important: we don&apos;t store your original files.</p>
    ),
  },
  {
    heading: "Contact",
    body: <p>Use the feedback button on the home page to ask about these terms.</p>,
  },
]

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms"
      updated="2 January 2027"
      intro="By creating an account or using EvidentiaAI, you agree to these terms."
      sections={sections}
    />
  )
}
