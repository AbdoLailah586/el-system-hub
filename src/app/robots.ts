import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/services", "/solutions", "/packages", "/portfolio", "/about", "/contact", "/consultation", "/faq"],
        disallow: ["/admin", "/portal", "/api"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
