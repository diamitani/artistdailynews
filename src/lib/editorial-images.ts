import { CategoryType } from "./types";

export const EDITORIAL_IMAGES = {
  studioLead: "/images/editorial/studio-lead.jpg",
  liveStage: "/images/editorial/live-stage.jpg",
  vinylPressing: "/images/editorial/vinyl-pressing.jpg",
  synthDesk: "/images/editorial/synth-desk.jpg",
} as const;

export function getEditorialFallbackImage(category?: CategoryType | string): string {
  switch (category) {
    case "financial":
    case "legal":
    case "business":
      return EDITORIAL_IMAGES.studioLead;
    case "streaming":
    case "marketing":
    case "culture":
    case "opportunities":
      return EDITORIAL_IMAGES.liveStage;
    case "podcasts":
      return EDITORIAL_IMAGES.vinylPressing;
    case "tech-ai":
    case "tutorials":
    case "social":
    default:
      return EDITORIAL_IMAGES.synthDesk;
  }
}

export function resolveArticleImage(imageUrl?: string | null, category?: CategoryType | string): string {
  const cleaned = (imageUrl || "").trim();
  if (
    cleaned &&
    !cleaned.includes("images.unsplash.com") &&
    !cleaned.includes("placeholder.com") &&
    !cleaned.includes("picsum.photos") &&
    (cleaned.startsWith("/") || /^https?:\/\//i.test(cleaned))
  ) {
    return cleaned;
  }
  return getEditorialFallbackImage(category);
}
