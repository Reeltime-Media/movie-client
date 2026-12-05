import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api-proxy/",
        "/auth/",
        "/link-device",
        "/login",
        "/my-library",
        "/pay/",
        "/payment/",
        "/profile",
        "/register",
        "/reset-password",
        "/forgot-password",
        "/delete-account",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
