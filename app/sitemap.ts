import type { MetadataRoute } from "next";
import { posts } from "@/data/posts";
import { SITE_URL } from "@/data/metadata";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["/", "/research/", "/writing/", "/experience/", "/side-projects/"];
  return [
    ...pages.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...posts.map((post) => ({
      url: `${SITE_URL}/blog/${post.id}/`,
      lastModified: post.updated ?? post.date,
    })),
  ];
}
