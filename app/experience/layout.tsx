import { pageMetadata } from "@/data/metadata";

// The page itself is a client component, which cannot export metadata.
export const metadata = pageMetadata({
  title: "Experience",
  description: "Applied Scientist at Adobe working on multimodal models for marketing and photo quality.",
  path: "/experience/",
});

export default function ExperienceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
