import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin/",
          "/driver/",
          "/customer/",
          "/api/",
          "/login",
          "/register",
          "/quote/",
          "/quotes/",
          "/track",
          "/reset-password",
        ],
      },
    ],
    sitemap: "https://chamatravels.com/sitemap.xml",
  };
}
