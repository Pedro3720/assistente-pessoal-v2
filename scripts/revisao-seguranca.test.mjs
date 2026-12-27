import { test } from "node:test";
import assert from "node:assert/strict";
import { UserError, errorText, isConnectionError, OFFLINE, SESSION_ENDED, AUTH_DOWN } from "../src/lib/errors.ts";
import { parseInput } from "../src/lib/validation/parse.ts";
import { imageTypeOf } from "../src/lib/storage/image-type.ts";
import { isPushEndpoint } from "../src/lib/push/hosts.ts";
import { networkOf, rateKey } from "../src/lib/rate-key.ts";
import { buildCsp } from "../src/lib/csp.ts";
import { sameBearer, sameSecret } from "../src/lib/secret.ts";
import { transactionInput } from "../src/lib/validation/finance.ts";
import { taskInput } from "../src/lib/validation/task.ts";
import { passwordInput } from "../src/lib/validation/auth.ts";
import { timeoutFetch } from "../src/lib/timeout-fetch.ts";

test("a mensagem escrita para a pessoa atravessa o digest", () => {
  const e = new UserError("Já existe uma categoria com esse nome.");
  // como o Next entrega em produção: texto trocado, digest preservado
  const prod = Object.assign(new Error("An error occurred in the Server Components render."), { digest: e.digest });
  assert.equal(errorText(prod, "x"), "Já existe uma categoria com esse nome.");
  const raw = Object.assign(new Error("An error occurred in the Server Components render."), { digest: "123" });
  assert.equal(errorText(raw, "Erro ao salvar"), "Erro ao salvar");
});

test("queda da internet, sessão vencida e servidor fora têm textos próprios", () => {
  assert.equal(errorText(new TypeError("Failed to fetch"), "x"), OFFLINE);
  assert.equal(errorText(new TypeError("Load failed"), "x"), OFFLINE);
  assert.equal(errorText(new Error(SESSION_ENDED), "x"), SESSION_ENDED);
  assert.equal(errorText(new Error(AUTH_DOWN), "x"), AUTH_DOWN);
  assert.equal(errorText(new Error("An unexpected response was received from the server."), "x"), "x");
  assert.equal(errorText("nada", "x"), "x");
  assert.ok(isConnectionError(new Error(AUTH_DOWN)));
  assert.ok(!isConnectionError(new Error(SESSION_ENDED)));
  assert.ok(!isConnectionError(new TypeError("x is not a function")));
});

test("validação fala português, inclusive nas regras sem mensagem", () => {
  const base = { description: "a", amount: 1, type: "expense", occurred_on: "2026-12-27" };
  assert.throws(() => parseInput(transactionInput, { ...base, description: "a".repeat(201) }), /até 200 caracteres/);
  assert.throws(() => parseInput(transactionInput, { ...base, amount: -5 }), /maior que zero/);
  assert.throws(() => parseInput(transactionInput, { ...base, amount: "5" }), /Dados inválidos/);
  assert.throws(() => parseInput(taskInput, { title: " " }), /Título obrigatório/);
  assert.throws(() => parseInput(passwordInput, { password: "1234567" }), /8 caracteres/);
  assert.equal(parseInput(transactionInput, base).amount, 1);
});

test("imagem vale pelo conteúdo", () => {
  const b = (...x) => new Uint8Array([...x, ...Array(12).fill(0)]);
  assert.equal(imageTypeOf(b(0xff, 0xd8, 0xff, 0xe0)).ext, "jpg");
  assert.equal(imageTypeOf(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)).ext, "png");
  assert.equal(imageTypeOf(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")).ext, "webp");
  assert.equal(imageTypeOf(new TextEncoder().encode("GIF89a......")).ext, "gif");
  for (const t of ["<script>alert(1)</script>", "<svg xmlns=", "%PDF-1.7", "RIFF\0\0\0\0WAVEfmt ", "GIF8", ""]) assert.equal(imageTypeOf(new TextEncoder().encode(t)), null, t);
});

test("aviso só vai para serviço de push conhecido", () => {
  for (const u of ["https://fcm.googleapis.com/fcm/send/abc", "https://web.push.apple.com/x", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-bl2p.notify.windows.com/w/?token=x"]) assert.ok(isPushEndpoint(u), u);
  for (const u of ["http://fcm.googleapis.com/x", "https://169.254.169.254/latest", "https://googleapis.com.atacante.com/x", "https://xgoogleapis.com/", "https://fcm.googleapis.com:8443/x", "https://a@fcm.googleapis.com/x", "javascript:alert(1)", "x"]) assert.ok(!isPushEndpoint(u), u);
});

test("rede de quem pede e chave sem dado pessoal", () => {
  assert.equal(networkOf("203.0.113.9, 10.0.0.1"), "203.0.113.9");
  assert.equal(networkOf("2001:db8:1:2:aaaa::1"), networkOf("2001:db8:1:2:bbbb:cccc:dddd:eeee"));
  assert.notEqual(networkOf("2001:db8:1:2::1"), networkOf("2001:db8:1:3::1"));
  assert.equal(networkOf(null), "desconhecida");
  const k = rateKey("login", "ana@exemplo.com|1.2.3.4", "s");
  assert.ok(!k.includes("ana") && !k.includes("1.2.3.4") && k.length >= 10 && k.length <= 120);
  assert.notEqual(k, rateKey("login", "ana@exemplo.com|1.2.3.4", "outro"));
});

test("CSP só roda script com o código da resposta", () => {
  const csp = buildCsp("abc", "https://x.supabase.co", false);
  const script = csp.match(/script-src[^;]*/)[0];
  assert.ok(script.includes("'nonce-abc'") && !script.includes("unsafe-inline") && !script.includes("unsafe-eval"));
  assert.ok(csp.includes("wss://x.supabase.co"));
});

test("segredo confere por igual e nunca com o servidor sem segredo", () => {
  assert.ok(sameSecret("a", "a") && !sameSecret("a", "b") && !sameSecret("", "") && !sameSecret("undefined", undefined));
  assert.ok(sameBearer("Bearer abc", "abc") && !sameBearer("Bearer ", "") && !sameBearer(null, "abc"));
});

test("chamada externa tem teto de espera", async () => {
  const slow = (_i, init) => new Promise((_, no) => init.signal.addEventListener("abort", () => no(init.signal.reason)));
  await assert.rejects(timeoutFetch(20, slow)("http://x"), { name: "TimeoutError" });
});
