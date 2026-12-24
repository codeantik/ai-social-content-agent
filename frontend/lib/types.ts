import type { FacebookPage } from "./api";

export type Mode = "chat" | "result";

export type Platform = "linkedin" | "facebook" | "instagram";

export type GenerationResult = {
  content: string;
  retrievalSources: string[];
  imageBase64: string | null;
  imageError: string | null;
  originalQuery: string;
  platform: Platform;
};

export type FacebookConnection = {
  connected: boolean;
  token: string | null;
  pages: FacebookPage[];
  selectedPageId: string | null;
  error: string | null;
};

export type LinkedInConnection = {
  connected: boolean;
  token: string | null;
  orgId: string;
  error: string | null;
};
