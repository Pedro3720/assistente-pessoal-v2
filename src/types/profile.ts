import type { Appearance } from "@/lib/appearance/schema";

export interface Profile {
  id: string;
  display_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  appearance: Appearance;
}
