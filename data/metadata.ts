import type { Metadata } from "next";
import { profile } from "./profile";

export const SITE_URL = "https://divyanshu25.github.io";
export const SITE_NAME = "Divyanshu Goyal";

// Structured data describing the site owner.
export const personLd = {
  "@type": "Person",
  "@id": `${SITE_URL}/#person`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  image: `${SITE_URL}/images/profile.jpg`,
  jobTitle: "Applied Scientist",
  worksFor: { "@type": "Organization", name: "Adobe" },
  alumniOf: [...new Set(profile.education.map((e) => e.institution))].map((name) => ({
    "@type": "CollegeOrUniversity",
    name,
  })),
  knowsAbout: profile.expertise,
  sameAs: [profile.social.linkedin, profile.social.scholar, profile.social.github],
};

interface PageInfo {
  title: string;
  description: string;
  path: string; // with leading and trailing slash
  image?: string;
  publishedTime?: string;
  modifiedTime?: string;
}

// Title, description, canonical URL and share preview for one page.
export function pageMetadata({ title, description, path, image, publishedTime, modifiedTime }: PageInfo): Metadata {
  const images = [image ?? "/images/share-card.jpg"];
  const shared = { title, description, url: path, siteName: SITE_NAME, images };
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: publishedTime
      ? { ...shared, type: "article", publishedTime, modifiedTime, authors: [`${SITE_URL}/`] }
      : { ...shared, type: "website" },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
