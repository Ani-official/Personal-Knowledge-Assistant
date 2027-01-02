import type { MetadataRoute } from "next"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://evidentiaai.vercel.app"

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date()

  return [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    ...["terms", "privacy"].map((page) => ({
      url: `${siteUrl}/${page}`,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ]
}
