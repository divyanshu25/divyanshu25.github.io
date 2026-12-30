import type { Metadata } from "next";

export const SITE_URL = "https://divyanshu25.github.io";
export const SITE_NAME = "Divyanshu Goyal";

interface PageInfo {
  title: string;
  description: string;
  path: string; // with leading and trailing slash
  image?: string;
  publishedTime?: string;
}

// Title, description, canonical URL and share preview for one page.
export function pageMetadata({ title, description, path, image, publishedTime }: PageInfo): Metadata {
  const images = [image ?? "/images/share-card.jpg"];
  const shared = { title, description, url: path, siteName: SITE_NAME, images };
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: publishedTime
      ? { ...shared, type: "article", publishedTime }
      : { ...shared, type: "website" },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
