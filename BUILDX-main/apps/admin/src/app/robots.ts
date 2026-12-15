import type { MetadataRoute } from "next";

/** The portal is private: never index it. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
