# Bonecos da Academia com músculos e poses fiéis (Onda 38): design

Data: 16/12/2026. Pedido do dono: bonecos mais bem acabados, com o formato dos músculos (referência: figura anatômica de frente, contorno fino, músculo trabalhado destacado), e cada exercício parecido com a execução real.

## Problema

- Hoje o bonequinho é um pictograma de traço grosso, sempre de perfil (`src/lib/gym/figure/`: `poses.ts`, `pick.ts`, `render.ts`).
- Os 431 exercícios da lista base usam só 51 poses. Alguns exemplos:
  - "rosca" tem 20 movimentos diferentes no mesmo desenho (concentrada, inclinada, bayesiana, arrastada, martelo...);
  - hinge, agachamento, afundo e abdominal têm de 13 a 15 cada;
  - "Pullover" cai no tríceps na polia;
  - elevação lateral e frontal são o mesmo desenho, porque de perfil ficam iguais.
- De perfil não dá para mostrar músculo de costas (dorsal, trapézio) nem movimento de lado (abdução, elevação lateral).

## Decisões (com o porquê e o que ficou de fora)

1. **Boneco articulado com músculos desenhados, em SVG 2D.**
   - Cada parte do corpo é desenhada uma vez, com as formas dos músculos, e montada por ângulos de articulação.
   - **Por quê:** dá uma pose por variação sem centenas de arquivos, continua leve e funciona no modo offline.
   - **Descartados:**
     - *mapa muscular + boneco do movimento*: dois desenhos por exercício e lista pequena só com um;
     - *modelos 3D no Blender*: centenas de imagens, já que o destaque muda por exercício, peso no offline e acabamento difícil de manter igual. Sem um modelo 3D musculoso pronto e com licença, o Blender não ajuda nesta rota 2D.
2. **Cores: cor da região.** Corpo claro translúcido com contorno fino. O músculo principal vai na cor da região (`muscleColor`, a mesma das etiquetas) e os secundários na mesma cor, com opacidade menor.
   - **Descartados:** as cores fixas da referência (azul e vermelho) e o "mapa de calor" (vermelho e laranja), porque não conversam com as etiquetas da Academia.
3. **Movimento:**
   - Nas listas (36 e 44 px), o momento de pico, parado.
   - Na página do exercício (112 px ou maior), loop suave entre a posição inicial e a final. Com `prefers-reduced-motion`, fica parado no pico.
   - **Descartados:** "fantasma do início" (figura clara por trás) e "só uma posição".
4. **Entrega em duas etapas:**
   - Etapa 1: corpo novo, animação e as famílias mais usadas (cerca de 250 exercícios).
   - Etapa 2: as famílias restantes.
   - O dono aprova a etapa 1 no app antes da 2.
   - **Descartado:** tudo de uma vez, porque demoraria a mostrar resultado.

## Arte do corpo

- **Estilo da referência, adaptado ao tema escuro** (ajustado na prévia aprovada):
  - preenchimento opaco `#262e3d` com contorno `#9aa3b4` só por fora (cada braço, perna e tronco é desenhado em duas passadas, contorno e depois preenchimento, para as juntas não aparecerem como círculos sobrepostos);
  - linhas internas entre músculos em `rgba(255,255,255,0.42)`, de 0,35 unidade;
  - cabeça lisa, sem rosto.
  - Por quê opaco: com o corpo translúcido, a sobreposição das peças nas juntas dava um efeito de manequim.
- **Três vistas:** `front`, `back` e `side`. Cada vista tem as suas peças:
  - cabeça e pescoço;
  - tronco (com quadril);
  - braço, antebraço e mão;
  - coxa, canela e pé.
- Na vista `side`, os membros do lado de lá ficam atrás e mais apagados, como hoje.
- **Peças:** cada peça é um grupo SVG em coordenadas locais, com o pivô na articulação de cima. Dentro dela, cada região muscular é um `<path>` marcado com um músculo do app:
  - **Tronco, frente:**
    - `chest` (peitoral);
    - `abs` (reto e oblíquos);
    - `shoulders` (deltoide anterior);
    - `traps` (borda superior).
  - **Tronco, costas:** `traps`, `lats`, `lower_back`, `shoulders` (deltoide posterior) e `glutes`.
  - **Tronco, perfil:** `chest`, `abs`, `lats` (borda), `shoulders`, `glutes` e `lower_back`.
  - **Braço:**
    - na frente, `biceps` e `shoulders`;
    - atrás, `triceps`;
    - de perfil, `biceps` à frente e `triceps` atrás;
    - antebraço: `forearms`.
  - **Coxa:**
    - na frente, `quads` e `adductors`;
    - atrás, `hamstrings`, `adductors` e `glutes` na prega;
    - de lado, `quads` à frente, `hamstrings` atrás e `abductors` no alto da lateral.
  - **Canela:** `calves` atrás e de lado.
- A junção entre as peças fica escondida por sobreposição, com a peça de cima por cima, e pelos topos arredondados.

## Modelo de pose

```ts
type View = "front" | "back" | "side";
interface Frame { hip: Pt; torso: number; arm: Limb; armFar?: Limb; leg: Limb; legFar?: Limb; foot?: number; footFar?: number; thighK?: number }
interface PoseDef {
  view: View;
  start: Frame;          // posição inicial
  peak: Frame;           // pico (vai para as listas)
  flip?: boolean;        // de bruços / de costas para a câmera no perfil
  load: Load;            // onde vai a carga
  cable?: Pt;            // roldana, quando na polia
  scene?: Prim[];        // banco, chão, apoio
  machine?: Prim[];      // estrutura quando é máquina, Smith ou polia
  anchor?: "foot";       // mantém o pé de cá parado no chão durante a animação
  bar?: boolean;         // frente/costas: barra ligando as duas mãos
}
```

- **Na vista `front` e `back`:**
  - os ângulos de braço e perna são no plano da tela, com abdução para o lado;
  - os dois lados são espelhados, salvo quando a pose define `armFar` ou `legFar`, como no exercício unilateral.
- `thighK` encurta a coxa (sentado visto de frente ou de costas, com a coxa apontando para a câmera).
- **Equipamento:** desenhado a partir de `equipment` e `load`, como hoje: barra, halter, kettlebell, anilha, polia com cabo até a mão, máquina e Smith.
- **Animação:**
  - Interpola cada ângulo de `start` até `peak` e volta, com easing suave, em cerca de 2,4 s por repetição e pausa curta no pico.
  - Roda no cliente só no tamanho grande: o `ExerciseAvatar` ganha `animate` na página do exercício.
- `figureSvg(ex, { frame })` gera o SVG de um quadro. Assim a lista continua com string estática, gerada no servidor ou no cliente.

## Catálogo da etapa 1

Execução conferida em guias de exercício (MuscleWiki, Fitwill, BarBend, Tua Saúde, TotalPass). Fontes dos casos menos óbvios no fim. Formato: **pose** (vista): início → pico. Exercícios.

**Bíceps:**
- **curl** (side): braço estendido ao lado do corpo → antebraço acima de 90°, cotovelo parado. Direta, simultânea, alternada, unilateral, barra W, pegadas aberta e fechada, 21, com corda, inversa e inversa barra W (pegada desenhada por cima).
- **curl_hammer** (side): igual, com o halter em pé (pegada neutra). Martelo e martelo cruzada.
- **curl_zottman** (side): sobe supinada e desce pronada (a mão gira no pico). Zottman.
- **curl_drag** (side): cotovelos vão para trás e a barra sobe rente ao tronco. Arrastada.
- **curl_bayesian** (side): de costas para a polia, braço estendido atrás do corpo → flexão com o cotovelo ainda atrás. Bayesiana.
- **curl_incline** (side): deitado no banco inclinado a cerca de 45°, braço pendurado atrás da linha do tronco → flexão. Inclinada, inclinada alternada e martelo inclinada.
- **curl_concentration** (side): sentado, tronco à frente, cotovelo apoiado na parte de dentro da coxa → flexão. Concentrada.
- **curl_preacher** (side): braço apoiado no banco Scott → flexão. Scott, Scott barra W, Scott unilateral. **curl_spider:** peito apoiado no banco inclinado, braço pendurado vertical. Spider.

**Tríceps:**
- **pushdown** (side): cotovelo junto ao corpo, antebraço a 90° → braço estendido para baixo. Tríceps pulley com barra, barra V, corda, pegada inversa, unilateral e cruzado.
- **triceps_overhead** (side): halter ou corda atrás da cabeça → braço estendido acima. Francês, francês com corda, francês unilateral.
- **skullcrusher** (side, deitado): barra acima do peito → antebraço desce até a testa. Testa, testa barra W, testa inclinado, testa unilateral.
- **jm_press** (side, deitado): cotovelos à frente, barra desce até o queixo. JM press.
- **tate_press** (front, deitado visto de cima): halteres juntos no alto → descem ao peito com os cotovelos abertos. Tate press.
  - Ajuste na implementação (16/12/2026): desenhado de perfil (antebraço dobra até o peito), que lê melhor no tamanho pequeno.
- **dip_bench** (side): mãos no banco atrás do corpo, pernas à frente → desce dobrando os cotovelos. Mergulho no banco, com peso.
- **dip** (side): nas paralelas, braço estendido → desce. Paralelas, com peso, mergulho, assistido, tríceps mergulho. **dip_chest:** tronco inclinado à frente. Mergulho para peito.
- **kickback_arm** (side): tronco a cerca de 45°, braço colado ao corpo → antebraço estendido para trás. Tríceps coice.

**Peito:**
- **press_lying** (side): barra no peito → braços estendidos. Supino reto, pegada neutra, fechado, guilhotina (barra no pescoço), no chão (cotovelo para no chão).
- **press_incline**, **press_decline** (side): o mesmo com o banco a 30° a 45° ou declinado.
- **press_seated** (side): na máquina sentada, empurrando à frente. Supino articulado, inclinado articulado, unilateral.
- **fly_lying** (front): braços abertos com leve flexão → halteres juntos acima do peito. Crucifixo reto, inclinado, declinado.
- **pec_deck** (front): sentado, braços abertos a 90° → braços fechados à frente. Crucifixo (máquina).
- **crossover** (front): em pé entre as polias, braços abertos → mãos se cruzam à frente. A altura das mãos muda: alto (de cima para baixo), médio e baixo (de baixo para cima). Crossover, alto, médio, baixo, unilateral; crucifixo na polia.
- **svend_press** (side): anilhas apertadas entre as palmas no peito → braços estendidos à frente. Svend press.
- **pushup** (side): prancha alta → peito perto do chão. Flexão de braço, aberta, diamante, com peso, explosiva, arqueiro (um braço aberto). Variantes de apoio:
  - pés elevados ou declinada: pés no banco;
  - inclinada: mãos no banco;
  - de joelhos;
  - pike: quadril alto e cabeça para baixo;
  - em parada de mão: de cabeça para baixo na parede;
  - suspensa: argolas.

**Costas:**
- **row_bent** (side): tronco a cerca de 45° ou pouco acima da linha do chão, braços pendurados → barra no abdômen. Remada curvada, supinada, neutra, Pendlay (tronco paralelo e barra no chão no início).
- **row_tbar** (side): igual, com a barra T entre as pernas e as mãos no peito. Remada cavalinho (barra), remada landmine.
- **row_one_arm** (side): joelho e mão no banco → halter sobe ao quadril. Serrote, unilateral, apoiada no banco.
- **row_renegade** (side): prancha sobre halteres → um braço rema. Remada renegada.
- **row_seated** (side): sentado, braços estendidos à frente → mãos no abdômen. Remada baixa, com corda, pegada aberta, supinada, unilateral, sentada, articulada; cavalinho (máquina).
- **row_inverted** (side): deitado sob a barra, corpo reto → peito na barra. Remada invertida, suspensa.
- **pulldown** (back): sentado, braços estendidos para cima → barra à frente do peito. Puxada frontal (aberta, fechada, neutra), supinada, com triângulo, unilateral, articulada; atrás da nuca (barra atrás da cabeça).
- **pullup** (back): pendurado → queixo acima da barra. Barra fixa, aberta, neutra, supinada, com peso, assistida, negativa.
- **straight_arm_pulldown** (side): braços estendidos acima → braços estendidos ao lado da coxa. Pulldown braços estendidos, com corda.
- **pullover** (side, deitado): halter acima do peito → braços estendidos atrás da cabeça. Pullover.
- **shrug** (front): braços pendurados → ombros sobem. Encolhimento, sentado, unilateral, atrás do corpo.

**Ombros:**
- **ohp** (front): halteres ou barra na altura dos ombros, cotovelos abaixo → braços estendidos acima. Desenvolvimento (sentado, em pé, militar em pé, pegada neutra, articulado, unilateral, por trás da nuca), push press (com flexão de joelho no início).
- **arnold** (front): começa com as palmas para o rosto, à frente → gira e estende acima. Desenvolvimento Arnold.
- **landmine_press** (side): barra inclinada no ombro → braço estendido em diagonal à frente. Desenvolvimento landmine.
- **lateral_raise** (front): braços ao lado do corpo → abertos até a altura dos ombros. Elevação lateral, sentado, unilateral, atrás do corpo. **lateral_raise_lying:** deitado de lado. **lateral_raise_incline:** de lado no banco inclinado.
- **front_raise** (side): braço estendido à frente da coxa → à frente na altura dos ombros. Elevação frontal, alternada, pegada neutra, com corda.
- **upright_row** (front): barra pendurada à frente → cotovelos altos e barra no peito. Remada alta, puxada alta para trapézio.
- **reverse_fly** (back): tronco inclinado, braços pendurados → abertos para os lados. Crucifixo inverso (halter e sentado), deitado no banco inclinado, remada para deltoide posterior. **reverse_pec_deck** (back): sentado na máquina, de frente para o encosto. Crucifixo inverso (máquina).
- **face_pull** (side): braços estendidos para a polia alta → mãos ao lado do rosto, cotovelos altos. Face pull, ajoelhado; rotação externa, elevação em Y e Y no banco ganham pose própria na etapa 2.

**Pernas:**
- **squat** (side): em pé → coxa paralela ao chão, tronco inclinado à frente. Agachamento, livre, box (caixa atrás), pausado, com salto. Variantes:
  - **squat_front:** barra na frente dos ombros, tronco mais reto. Frontal, Zercher (barra na dobra dos cotovelos).
  - **squat_goblet:** peso junto ao peito. Goblet, landmine.
  - **squat_sumo** (front): pés afastados e virados para fora. Sumô, sumô pés no step.
  - **pistol** (side): numa perna, a outra estendida à frente. Pistol.
  - **sissy** (side): na ponta dos pés, joelhos à frente, corpo inclinado para trás a partir dos joelhos, quadril estendido. Sissy.
- **hack_squat** (side): costas no encosto inclinado da máquina. Hack, hack invertido (de frente para o encosto), pêndulo, V squat, belt squat (cinto no quadril).
- **leg_press** (side): sentado na máquina a 45°, joelhos dobrados → pernas estendidas. Leg press 45°, unilateral, pés altos, pés baixos. **leg_press_horizontal:** encosto reto, plataforma vertical. Horizontal. **leg_press_vertical:** deitado, empurrando para cima. Vertical.
- **lunge** (side): em pé → passo à frente, os dois joelhos a 90°. Afundo, passada, reverso (passo para trás). **bulgarian:** pé de trás no banco. Búlgaro e búlgaro foco glúteo (tronco mais à frente). **lunge_lateral** (front): passo para o lado. Afundo lateral, cossaco (agachado de um lado, a outra perna estendida com a ponta para cima). **lunge_cross** (front): perna cruza por trás. Passada cruzada.
- **leg_extension** (side): sentado, joelho a 90° → perna estendida. Cadeira extensora, unilateral.
- **leg_curl_lying** (side, de bruços): perna estendida → calcanhar ao glúteo. Mesa flexora, unilateral, flexora deitado.
- **leg_curl_seated** (side): sentado com a perna estendida → perna dobrada sob o assento. Cadeira flexora, unilateral. **leg_curl_standing:** em pé, uma perna dobra para trás. Flexora em pé. **leg_curl_ball:** deitado com os pés na bola, quadril alto → puxa a bola. Flexora na bola suíça.
- **deadlift** (side): barra no chão, quadril abaixo do ombro e joelhos dobrados → em pé. Levantamento terra, com déficit (sobre anilha), trap bar, rack pull (barra no joelho). **deadlift_sumo** (front): pés bem afastados e mãos por dentro das pernas. Terra sumô, stiff pegada sumô.
- **rdl** (side): em pé → quadril vai para trás, joelhos quase estendidos, barra até a canela. Stiff, terra romeno. **rdl_single:** numa perna, a outra sobe atrás. Stiff unilateral, terra romeno unilateral.
- **swing** (side): kettlebell entre as pernas, quadril atrás → em pé com o peso na altura do peito. Swing, swing unilateral. **pull_through** (side): de costas para a polia baixa, o cabo passa entre as pernas. Pull through.
- **calf_raise** (side): em pé com o calcanhar baixo → na ponta dos pés. Em pé, unilateral, vertical, no hack. **calf_seated:** sentado com o peso nos joelhos. Sentado. **calf_leg_press:** na máquina de leg press, empurrando com a ponta dos pés. No leg press. **calf_donkey:** tronco inclinado a 90°. Donkey. **tibialis:** de costas para a parede, levanta a ponta dos pés. Tibial anterior.

**Abdômen:**
- **crunch** (side): deitado, joelhos dobrados → ombros saem do chão. Abdominal, supra, supra com peso, na bola (deitado sobre a bola). Variantes:
  - declinado: banco declinado;
  - máquina: sentado na máquina;
  - **crunch_oblique:** giro do tronco até o joelho oposto. Oblíquo, bicicleta, lateral;
  - **crunch_cable** (side): ajoelhado de frente para a polia alta → tronco enrola para baixo. Abdominal ajoelhado.
- **rower_crunch** (side): sentado no chão, inclinado para trás no cóccix, pernas estendidas → joelhos ao peito. Abdominal remador, canivete (pernas e braços se encontram estendidos).
- **leg_raise** (side, deitado): pernas estendidas no chão → pernas a 90°. Elevação de pernas deitado, infra, infra no banco, tesoura, vela (quadril sobe), hollow rock (corpo em canoa). **hanging_raise** (side): pendurado na barra → joelhos ou pernas sobem. Elevação de joelhos na barra, de pernas na barra, toque nos pés na barra, na paralela (apoiado nos antebraços), infra na paralela, limpador de para-brisa (pernas sobem e giram).
- **dragon_flag** (side): deitado no banco segurando atrás da cabeça, corpo reto e apoiado só nos ombros. Dragon flag.
- **russian_twist** (front): sentado inclinado para trás, pés fora do chão → gira o tronco de um lado para o outro. Giro russo.
- **woodchop** (front): cabo puxado na diagonal com giro do tronco. Lenhador alto (de cima para baixo) e baixo (de baixo para cima).
- **pallof** (front): de lado para a polia, mãos no peito → braços estendidos à frente sem girar. Pallof press, rotação de tronco. **landmine_rotation:** barra em arco de um lado ao outro. Abdominal landmine.
- **plank** (side): prancha nos antebraços. **mountain_climber:** prancha alta, um joelho ao peito. Escalador. **ab_wheel:** de joelhos → corpo estendido à frente. Roda abdominal; em pé (sem os joelhos).

## Etapa 2 (resto, mesma regra)

Poses próprias, no mesmo modelo, para:
- glúteo: elevação pélvica e ponte, coice, quatro apoios, abdução e adução (cadeiras, deitado, em pé, polia, com tornozeleira, com bola), caminhada lateral;
- lombar e posterior: hiperextensão, superman, perdigueiro, bom dia, glute ham raise, flexão nórdica;
- subida no banco;
- antebraço: rosca de punho, inversa e atrás do corpo, enrolador;
- carregar peso: caminhada do fazendeiro, pegada;
- ombro: rotação externa, elevação em Y, Y no banco inclinado;
- levantamento turco, flexão lateral de tronco;
- qualquer exercício que ainda cair numa pose genérica.

## Regras de escolha (`pick.ts`)

- Continua por regras de nome (sem acento), em ordem de prioridade, com o equipamento decidindo o que muda, como a máquina no supino.
- As regras novas entram **antes** das genéricas. Por exemplo, "rosca bayesiana" vem antes de "rosca".
- Sem regra, vale a pose do músculo principal, como hoje.

## Testes (`scripts/*.test.mjs`)

- Todo exercício da lista base cai numa pose que existe. A lista vem de um fixture com os nomes, o equipamento e o músculo, tirado da lista base (migrações 0027 e 0030), sem dado de usuário.
- Casos-chave da pesquisa vão para a pose esperada:
  - "Rosca Bayesiana (Polia)" para `curl_bayesian`;
  - "Rosca Concentrada (Halter)" para `curl_concentration`;
  - "Elevação Lateral (Halter)" para `lateral_raise`;
  - "Elevação Frontal (Halter)" para `front_raise`;
  - "Pullover (Halter)" para `pullover`;
  - "Leg Press Horizontal (Máquina)" para `leg_press_horizontal`;
  - "Agachamento Sissy (Peso do corpo)" para `sissy`;
  - "Tríceps Tate Press (Halter)" para `tate_press`;
  - "Abdominal Remador (Peso do corpo)" para `rower_crunch`.
- Teto de agrupamento na etapa 1: nenhuma pose das famílias da etapa 1 com mais de 12 exercícios. Hoje a rosca tem 28.
- O SVG do quadro tem o `<path>` do músculo principal com a cor da região e os secundários com opacidade menor.
- A animação usa só `start` e `peak`, e cada ângulo interpolado fica entre os dois.

## Fora do escopo

- Sem migração e sem mudança de dados: o desenho é calculado do nome, do equipamento e dos músculos.
- Sem mudança no layout das telas além do boneco. O `ExerciseAvatar` mantém os tamanhos de 36, 44 e 112 px.

## Fontes da pesquisa (casos menos óbvios)

- Rosca bayesiana: [MuscleWiki](https://musclewiki.com/pt-br/exercise/cable-bilateral-bayesian-curl).
- Rosca arrastada: [Fitwill](https://fitwill.app/pt-br/exercise/0038/barbell-drag-curl/), [BarBend](https://barbend.com/drag-curl/).
- Remada cavalinho: [Tua Saúde](https://www.tuasaude.com/remada/).
- Agachamento sissy: [Tua Saúde](https://www.tuasaude.com/agachamento-sissy/), [Fitwill](https://fitwill.app/pt-br/exercise/4032/weighted-sissy-squat/).
- Tate press: [GetFitCraft](https://getfitcraft.com/pt/exercises/tate-press), [BarBend](https://barbend.com/tate-press/).
- Abdominal remador: [Psicopedagogia](https://psicopedagogia.com.br/conteudo/abdominal-remador-como-fazer-e-beneficios), [TotalPass](https://totalpass.com/br/blog/atividade-fisica/abdominal-remador).

## Ajuste depois da etapa 1 (16/12/2026): boneco maior nas listas

- **Pedido:** os bonecos ficaram difíceis de ver nas listas (44 px). O dono viu fundo branco (opções A, B e C) e preferiu manter o fundo escuro; depois viu cinco tamanhos e escolheu **56 px com o boneco ajustado ao corpo** (opção C da prévia `tamanho.html`).
- **Descartados:** fundo branco (o dono preferiu o fundo atual), 64 px (ocupa mais a linha), 56 e 64 px com o mesmo desenho (o boneco continua pequeno dentro do quadro).
- **Regra do enquadramento:** nas listas (tamanhos `sm` e `md`), o `viewBox` vira um quadrado em volta do corpo, juntando os quadros de início e pico (cabeça, ombros, cotovelos, punhos, mãos, quadris, joelhos, tornozelos e ponta dos pés), com folga para a largura dos membros e o peso na mão. Chão, aparelho e cabos ficam cortados na borda. Cada exercício tem a sua escala.
- **Página do exercício:** continua no quadro inteiro de 64 (112 px, animado), sem enquadramento.
- **Tamanho:** `md` passa de 44 para 56 px (`h-14 w-14`, canto de 20 px).
