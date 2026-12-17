// Rodar: node --import ./scripts/ts-hooks.mjs --test scripts/teclado.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { keyboardInset, isKeyboardOpen, isEditableTarget } from "../src/lib/keyboard.ts";

test("keyboardInset: iPhone, teclado de 336 px sem deslocamento", () => {
  assert.equal(keyboardInset({ innerHeight: 844, vvHeight: 508, vvOffsetTop: 0 }), 336);
});

test("keyboardInset: iPhone com a tela deslocada 120 px pelo Safari", () => {
  assert.equal(keyboardInset({ innerHeight: 844, vvHeight: 508, vvOffsetTop: 120 }), 216);
});

test("keyboardInset: Android com resizes-content (a janela encolhe junto)", () => {
  assert.equal(keyboardInset({ innerHeight: 480, vvHeight: 480, vvOffsetTop: 0 }), 0);
});

test("keyboardInset: nunca negativo e sempre inteiro", () => {
  assert.equal(keyboardInset({ innerHeight: 500, vvHeight: 520, vvOffsetTop: 10 }), 0);
  assert.equal(keyboardInset({ innerHeight: 844, vvHeight: 507.6, vvOffsetTop: 0 }), 336);
});

test("isKeyboardOpen: queda de 300 px com campo focado abre", () => {
  assert.equal(isKeyboardOpen({ baselineHeight: 844, vvHeight: 544, editableFocused: true }), true);
});

test("isKeyboardOpen: queda de 90 px (barra do navegador) não abre", () => {
  assert.equal(isKeyboardOpen({ baselineHeight: 844, vvHeight: 754, editableFocused: true }), false);
});

test("isKeyboardOpen: sem campo focado não abre", () => {
  assert.equal(isKeyboardOpen({ baselineHeight: 844, vvHeight: 508, editableFocused: false }), false);
});

test("isEditableTarget: campos de texto contam, botões e caixas não", () => {
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "text" }), true);
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "" }), true);
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "number" }), true);
  assert.equal(isEditableTarget({ tagName: "TEXTAREA" }), true);
  assert.equal(isEditableTarget({ tagName: "SELECT" }), true);
  assert.equal(isEditableTarget({ tagName: "DIV", isContentEditable: true }), true);
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "checkbox" }), false);
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "radio" }), false);
  assert.equal(isEditableTarget({ tagName: "INPUT", type: "button" }), false);
  assert.equal(isEditableTarget({ tagName: "BUTTON" }), false);
  assert.equal(isEditableTarget(null), false);
});

test("barras fixas: sem diferença não mexe; janela curta desce; com teclado não mexe", async () => {
  const { fixedShift } = await import("../src/lib/keyboard.ts");
  assert.equal(fixedShift({ innerHeight: 844, vvHeight: 844, vvOffsetTop: 0, keyboardOpen: false }), 0);
  assert.equal(fixedShift({ innerHeight: 844, vvHeight: 844.6, vvOffsetTop: 0, keyboardOpen: false }), 0); // arredondamento
  // janela de layout acaba 300 px acima do fim da área visível: barras descem 300
  assert.equal(fixedShift({ innerHeight: 544, vvHeight: 844, vvOffsetTop: 0, keyboardOpen: false }), 300);
  // área visível deslocada para baixo dentro da janela: barras descem junto
  assert.equal(fixedShift({ innerHeight: 844, vvHeight: 844, vvOffsetTop: 120, keyboardOpen: false }), 120);
  // área visível acaba antes do fim da janela: barras sobem
  assert.equal(fixedShift({ innerHeight: 844, vvHeight: 744, vvOffsetTop: 0, keyboardOpen: false }), -100);
  assert.equal(fixedShift({ innerHeight: 844, vvHeight: 508, vvOffsetTop: 0, keyboardOpen: true }), 0);
});
