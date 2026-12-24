import type { MetadataRoute } from "next";
import { getEnv } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getEnv().NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/register"],
        disallow: [
          "/api/",
          "/dashboard/",
          "/analytics/",
          "/farms/",
          "/crops/",
          "/cultivation/",
          "/tasks/",
          "/inventory/",
          "/purchasing/",
          "/workforce/",
          "/machinery/",
          "/harvest/",
          "/sales/",
          "/finance/",
          "/notifications/",
          "/settings/",
          "/organizations/",
          "/profile/",
        ],
      },
    ],
    host: baseUrl,
  };
}
