// Cifra senhas fictícias com a mesma regra de src/lib/crypto.ts (AES-256-GCM, iv:tag:dado em base64).
// Lê a chave do .env.local do projeto sem imprimi-la. Entrada: JSON (lista de textos) no stdin.
import crypto from "node:crypto";
import fs from "node:fs";

const env = fs.readFileSync(process.argv[2], "utf8");
const hex = env.match(/^APP_ENCRYPTION_KEY=(.*)$/m)?.[1]?.trim().replace(/^"|"$/g, "");
const key = Buffer.from(hex, "hex");
if (key.length !== 32) throw new Error("chave inválida");
const plains = JSON.parse(fs.readFileSync(0, "utf8"));
const out = plains.map((p) => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(p, "utf8"), c.final()]);
  return `${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${enc.toString("base64")}`;
});
process.stdout.write(JSON.stringify(out));
