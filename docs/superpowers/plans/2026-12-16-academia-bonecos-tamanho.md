# Bonecos maiores nas listas: plano

Spec: `docs/superpowers/specs/2026-12-16-academia-bonecos-musculos-design.md`, seção "Ajuste depois da etapa 1". Branch `onda38-tamanho`.

## Task 1: enquadramento pelo corpo (`src/lib/gym/figure/render.ts`)
- `limbs()` devolve também os pontos do membro (ombro, cotovelo, punho, mão, quadril, joelho, tornozelo, ponta do pé).
- `bodyBox(pose)`: junta os pontos dos quadros 0 e 1 (perfil: membros de cá e de lá; frente e costas: lado direito refletido pelo eixo do tronco; sem pernas quando `noLegs`), mais a cabeça, e devolve o quadrado com folga.
- `renderFigure(ex, t, fit = false)`, `figureSvg(ex, fit = false)` com o `fit` na chave do cache; com `fit`, o `viewBox` é o do `bodyBox`.
- Testes em `scripts/bonecos.test.mjs`: com `fit` o quadro é menor que 64 e contém os pontos do corpo; sem NaN nos 431.

## Task 2: lista em 56 px (`src/components/gym/chips.tsx`)
- `md`: `h-14 w-14 rounded-[20px]`; `sm` e `md` usam `figureSvg(ex, true)`; `lg` (animado) continua sem `fit`.

## Task 3: conferir e registrar
- `npm test`, `npm run build`, `rg "—|–" src`; conferir logado biblioteca, ficha, treino e histórico a 360 px; HANDOFF 3.48, Obsidian e ledger.
