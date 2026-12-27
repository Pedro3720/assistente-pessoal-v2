import { createHmac } from "node:crypto";

/** A rede de quem pede. No IPv6 uma casa tem trilhões de endereços: vale o começo (/64), igual para todos eles. */
export function networkOf(ip: string | null | undefined): string {
  const first = (ip ?? "").split(",")[0].trim().toLowerCase();
  if (!first) return "desconhecida";
  if (!first.includes(":") || first.startsWith("::ffff:")) return first.replace("::ffff:", "");
  const [head, tail = ""] = first.split("::");
  const left = head.split(":").filter(Boolean);
  const right = tail.split(":").filter(Boolean);
  const full = first.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return full.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, "")).join(":");
}

/** Chave guardada no banco: HMAC, para a tabela não revelar e-mail nem IP. */
export function rateKey(name: string, identifier: string, secret: string): string {
  return `${name}:${createHmac("sha256", secret).update(`${name}|${identifier}`).digest("base64url")}`;
}
