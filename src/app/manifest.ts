import type { MetadataRoute } from "next";

/** Home screen install: name, colours and the lime Sewa icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sewa",
    short_name: "Sewa",
    description: "Trusted local services in Sri Lanka.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#163300",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
