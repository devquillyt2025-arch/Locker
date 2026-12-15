import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Locker",
    short_name: "Locker",
    description: "Your private index of documents, accounts and details",
    start_url: "/",
    display: "standalone",
    background_color: "#0a100e",
    theme_color: "#0e1713",
    icons: [
      { src: "/locker-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/locker-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
