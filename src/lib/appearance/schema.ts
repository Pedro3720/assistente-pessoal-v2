import { z } from "zod";

export const PHOTO_PRESETS = [
  { key: "manha", label: "Manhã" },
  { key: "lago", label: "Lago" },
  { key: "floresta", label: "Mata" },
  { key: "tarde", label: "Tarde" },
  { key: "noite", label: "Noite" },
  { key: "cidade", label: "Cidade" },
] as const;

export type PhotoPreset = (typeof PHOTO_PRESETS)[number]["key"];
export type PresetOrCustom = PhotoPreset | "custom";

const PRESET_OR_CUSTOM = ["manha", "lago", "floresta", "tarde", "noite", "cidade", "custom"] as const;

export const SOLID_COLORS = [
  { hex: "#0B0F17", label: "Azul-marinho" },
  { hex: "#2E2E33", label: "Grafite" },
  { hex: "#1E3A5F", label: "Azul" },
  { hex: "#1F4D3A", label: "Verde" },
  { hex: "#5A1F33", label: "Vinho" },
  { hex: "#3B2F7A", label: "Índigo" },
  { hex: "#5A3E26", label: "Café" },
  { hex: "#0F4C5C", label: "Petróleo" },
  { hex: "#4A2A5E", label: "Ameixa" },
  { hex: "#7A2E2E", label: "Terracota" },
  { hex: "#6B4A1F", label: "Bronze" },
] as const;

const HEX = /^#[0-9a-fA-F]{6}$/;

// Só aceitamos foto própria vinda do nosso bucket (a CSP também barraria outro host).
const BG_PATH = "/storage/v1/object/public/backgrounds/";

function isOwnBackgroundUrl(raw: string): boolean {
  try {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!base) return false;
    const u = new URL(raw);
    if (u.origin !== new URL(base).origin) return false;
    if (!u.pathname.startsWith(BG_PATH) || u.pathname.length === BG_PATH.length) return false;
    // sem "..", "." nem escapes que reescrevam o caminho
    return !u.pathname.slice(BG_PATH.length).split("/").some((seg) => seg === ".." || seg === "." || /%2e|%2f|%5c/i.test(seg));
  } catch {
    return false;
  }
}

export type Appearance = {
  mode: "photo" | "color";
  preset: PresetOrCustom;
  color: string;
  customUrl: string | null;
  auto: boolean;
  dim: number;
  blur: number;
};

export const DEFAULT_APPEARANCE: Appearance = {
  mode: "photo",
  preset: "lago",
  color: "#0B0F17",
  customUrl: null,
  auto: false,
  dim: 38,
  blur: 0,
};

const D = DEFAULT_APPEARANCE;

// Leitura tolerante: cada campo ausente ou inválido cai no padrão, sem derrubar os outros.
const storedSchema = z.object({
  mode: z.enum(["photo", "color"]).catch(D.mode),
  preset: z.enum(PRESET_OR_CUSTOM).catch(D.preset),
  color: z.string().regex(HEX).catch(D.color),
  customUrl: z
    .string()
    .refine(isOwnBackgroundUrl)
    .nullable()
    .catch(D.customUrl),
  auto: z.boolean().catch(D.auto),
  dim: z.number().int().min(0).max(80).catch(D.dim),
  blur: z.number().int().min(0).max(20).catch(D.blur),
});

export function parseAppearance(raw: unknown): Appearance {
  const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const a = storedSchema.parse(obj);
  if (a.preset === "custom" && !a.customUrl) return { ...a, preset: D.preset };
  return a;
}

// Escrita vinda do navegador: estrita. customUrl nunca vem do cliente (o servidor guarda).
export const appearanceInput = z.object({
  mode: z.enum(["photo", "color"]),
  preset: z.enum(PRESET_OR_CUSTOM),
  color: z.string().regex(HEX),
  auto: z.boolean(),
  dim: z.number().int().min(0).max(80),
  blur: z.number().int().min(0).max(20),
});
export type AppearanceInput = z.infer<typeof appearanceInput>;
