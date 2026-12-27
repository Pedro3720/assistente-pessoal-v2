"use client";

/** Último recurso: até o layout falhou, então a página se vira sem os estilos do app. */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeContent: "center", gap: 16, padding: 24, textAlign: "center", fontFamily: "system-ui, sans-serif", background: "#05070c", color: "#fff" }}>
        <h1 style={{ fontSize: 22, margin: 0 }}>O Zênite não abriu</h1>
        <p style={{ margin: 0, color: "#c3c9d6" }}>Aconteceu um erro inesperado. Seus dados continuam salvos.</p>
        <button type="button" onClick={reset} style={{ justifySelf: "center", border: 0, borderRadius: 999, padding: "12px 22px", fontWeight: 600, fontSize: 15 }}>
          Tentar de novo
        </button>
      </body>
    </html>
  );
}
