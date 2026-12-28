import type { Game } from "@/lib/catalog";

/** Each franchise's accent colours and tagline. Used on the homepage tiles and franchise banners. */
export const FRANCHISE: Record<Game, { tagline: string; blurb: string; bg: string; accent: string; ring: string }> = {
  pokemon: {
    tagline: "Cosmic power, sealed and slabbed",
    blurb: "Sealed, singles, Japanese",
    bg: "bg-[radial-gradient(120%_140%_at_100%_0%,rgb(112_71_235/0.55),transparent_55%),radial-gradient(90%_120%_at_0%_100%,rgb(57_133_255/0.40),transparent_60%),linear-gradient(135deg,#120c2e,#0b1230)]",
    accent: "text-gold",
    ring: "hover:border-[#8f6bff]/70",
  },
  "one-piece": {
    tagline: "Set sail for the grand line",
    blurb: "Booster boxes and extra boosters",
    bg: "bg-[radial-gradient(120%_140%_at_100%_0%,rgb(190_30_45/0.55),transparent_55%),radial-gradient(90%_120%_at_0%_100%,rgb(245_206_83/0.18),transparent_60%),linear-gradient(135deg,#1c0a0d,#120709)]",
    accent: "text-[#ffcf6a]",
    ring: "hover:border-[#e0434f]/70",
  },
  "dragon-ball": {
    tagline: "Raw energy, card by card",
    blurb: "Fusion World boxes and packs",
    bg: "bg-[radial-gradient(120%_140%_at_100%_0%,rgb(57_160_255/0.55),transparent_55%),radial-gradient(90%_120%_at_0%_100%,rgb(200_215_235/0.20),transparent_60%),linear-gradient(135deg,#071a33,#0a1222)]",
    accent: "text-[#bfe1ff]",
    ring: "hover:border-[#4fb0ff]/70",
  },
  sports: {
    tagline: "Rookies, autos and premium boxes",
    blurb: "Topps Premier League and more",
    bg: "bg-[radial-gradient(120%_140%_at_100%_0%,rgb(245_206_83/0.30),transparent_55%),radial-gradient(90%_120%_at_0%_100%,rgb(190_200_215/0.18),transparent_60%),linear-gradient(135deg,#141414,#0a0a0a)]",
    accent: "text-gold",
    ring: "hover:border-gold/70",
  },
};
