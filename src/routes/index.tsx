import { createFileRoute } from "@tanstack/react-router";

import { PixelBasketball } from "@/components/PixelBasketball";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pixel Basketball 5v5 — play against bots" },
      { name: "description", content: "Retro pixel street basketball in your browser: shoot, pass, steal and dunk in 5v5 games against bots." },
      { property: "og:title", content: "Pixel Basketball 5v5" },
      { property: "og:description", content: "Retro pixel street basketball in your browser: 5v5 against bots." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <PixelBasketball />;
}
