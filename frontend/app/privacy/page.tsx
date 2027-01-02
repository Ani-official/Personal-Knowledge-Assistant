import type { Metadata } from "next"

import LegalPage, { type LegalSection } from "@/components/landing/legal-page"

export const metadata: Metadata = {
  title: "Privacy",
  description: "What EvidentiaAI stores, which services process your text, and how to delete it.",
  alternates: { canonical: "/privacy" },
}

// Describes what the code does today. Update it when storage, providers or
// deletion change (backend/app/models, services/rag.py, api/upload.py).
const sections: LegalSection[] = [
  {
    heading: "What we store",
    body: (
      <ul>
        <li><strong>Your account:</strong> your email address and, if you use one, a hashed password. We never store the password itself.</li>
        <li><strong>Your documents:</strong> the file name, the text extracted from each page, and a search index of that text. The original file is deleted once its text has been extracted.</li>
        <li><strong>Your chats:</strong> your questions, the answers, and the passages shown as evidence.</li>
        <li><strong>Your OpenRouter key,</strong> if you link one to your account. It is stored encrypted, and deleted when you remove it. A key you save only in your browser is sent with each question but not stored by us.</li>
        <li><strong>Feedback you send,</strong> with your name and email if you choose to give them.</li>
      </ul>
    ),
  },
  {
    heading: "Who processes your text",
    body: (
      <>
        <p>Answering questions means sending text to other companies:</p>
        <ul>
          <li><strong>Jina AI</strong> receives the text of your documents to build the search index, and your questions with candidate passages to find the best matches.</li>
          <li><strong>OpenRouter</strong> receives your question and the matching passages, and passes them to the AI model you chose.</li>
          <li><strong>Neon, Render, and Vercel</strong> host the database, the server, and this website.</li>
          <li><strong>Google</strong> confirms your email address if you sign in with Google.</li>
        </ul>
        <p>Each has its own privacy policy. Some AI model providers, particularly of free models, may keep the text they receive or use it to improve their models. Please don&apos;t upload documents you aren&apos;t allowed to share with these services.</p>
      </>
    ),
  },
  {
    heading: "In your browser",
    body: (
      <p>We use your browser&apos;s storage to keep you signed in and to remember unsent drafts and preferences. Vercel Analytics measures page visits.</p>
    ),
  },
  {
    heading: "Deleting your data",
    body: (
      <>
        <p>Deleting a document removes its extracted text and search index from our database. Deleting a chat removes its messages.</p>
        <p>Chats are kept when you delete the document they were about, and they can include passages quoted from it. Delete those chats too if you want the quotes removed.</p>
        <p>There is no button to delete a whole account yet. Ask us through the feedback form and include your account email.</p>
      </>
    ),
  },
  {
    heading: "Contact",
    body: <p>Use the feedback button on the home page to ask a question or request deletion. Include your email if you would like a reply.</p>,
  },
]

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy"
      updated="2 January 2027"
      intro="EvidentiaAI works by reading your documents, so you should know exactly where their text goes."
      sections={sections}
    />
  )
}
