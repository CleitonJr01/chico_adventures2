# Chico Adventures 2 · Distrito do Sinal

## Diagnóstico antes da implementação

| Prioridade | Problema | Impacto |
| --- | --- | --- |
| Crítica | A lista de spawns era aplicada duas vezes. | Dezoito inimigos disputavam nove posições, prejudicando leitura, desempenho e balanceamento. |
| Alta | A arena tinha reaparecimento infinito como único modo. | Faltavam objetivos, checkpoints e uma conclusão que testasse o domínio dos controles. |
| Alta | Os inimigos dividiam um padrão de perseguição e investida. | A melhor resposta se repetia e a coordenação era implícita. |
| Alta | A pontuação dependia do contador de acertos. | Repetir o mesmo golpe rendia mais do que combinar técnicas. |
| Alta | O mapa usava caixas contornadas num piso xadrez. | Poucos marcos orientavam o jogador e não havia rotas desenhadas para ensinar movimentos. |
| Alta | Alcance e impacto de vários golpes dependiam de valores implícitos. | Era difícil ajustar a legibilidade e evitar interações através de paredes. |
| Média | Janela de salto, atrito, queda e transições estavam espalhados pelo controlador. | Balancear o parkour exigia mudanças em vários trechos. |
| Média | Tremor e FOV tinham ganhos altos e nenhum ajuste. | A câmera competia com a leitura dos ataques em movimento. |
| Média | O HUD exibia uma lista permanente de comandos. | A interface ocupava a atenção mesmo durante o combate. |
| Média | Áudio tinha uma faixa em loop e efeitos sintetizados isolados. | Faltavam mudanças de intensidade por situação e diferenciação por superfície. |
| Média | Assets, geometria e pipeline locais já funcionavam, com pool parcial e timestep fixo. | Há uma base aproveitável. Cenário estático e avisos de combate são bons candidatos a compartilhamento e instanciamento. |

## Pesquisa aplicada

As decisões abaixo são interpretações para o Chico a partir das páginas e apresentações listadas.

| Referência | Decisão para o projeto |
| --- | --- |
| [ULTRAKILL, New Blood](https://store.steampowered.com/app/1229490/ULTRAKILL/) | Pontuar variedade, ritmo e risco. Penalizar repetições sucessivas da mesma ação. |
| [Bomb Rush Cyberfunk, Team Reptile](https://store.steampowered.com/app/1353230/Bomb_Rush_Cyberfunk/) | Usar tipografia, sinalização e rotas de movimento como parte da identidade urbana. |
| [Hi-Fi RUSH, entrevista com Tango Gameworks](https://news.xbox.com/en-us/2023/10/04/hi-fi-rush-exclusive-oral-history/) | Sincronizar pose, voz dos efeitos e impacto no mesmo evento de combate. |
| [Devil May Cry 5, Capcom](https://store.steampowered.com/app/601150/Devil_May_Cry_5/) | Dar função diferente a lançar, manter no ar, aproximar e finalizar. |
| [Ghostrunner, 505 Games](https://store.steampowered.com/app/1139900/Ghostrunner/) | Pôr o percurso na trajetória dos encontros, com espaço para corrigir no ar. |
| [Neon White, página da editora na Steam](https://store.steampowered.com/app/1533420/Neon_White/) | Oferecer rotas com tempo registrado e percursos que o jogador pode encurtar ao dominar a movimentação. |
| [Pseudoregalia, rittzler](https://store.steampowered.com/app/2365810/Pseudoregalia/) | Dar ao cenário vertical a função de revelar atalhos e colecionáveis à medida que o jogador aprende as manobras. |
| [Hyper Light Breaker, Heart Machine](https://store.steampowered.com/app/1534840/Hyper_Light_Breaker/) | Reservar cor intensa para marcos, ameaças e objetos interativos em ambientes de silhueta simples. |
| [Sifu, análise de combate pela Sloclap](https://blog.playstation.com/?p=356872) | Diferenciar dano, pressão de postura e abertura para finalização. Usar antecipação legível. |
| [Sunset Overdrive, Insomniac na GDC](https://gdcvault.com/play/1022342/Transitioning-from-Linear-to-Open) | Costurar áreas com rotas alternativas e manter deslocamento durante os encontros. |
| [Risk of Rain 2, Hopoo Games](https://store.steampowered.com/app/632360/Risk_of_Rain_2/) | Alterar a composição dos encontros e conservar uma arena separada para pontuação. |
| [A Short Hike, Adam Robinson-Yu na GDC](https://gdcvault.com/play/1028679/) | Concentrar a primeira entrega numa região compacta com orientação por marcos e exploração opcional. |
| [Maddy Thorson sobre o controle de Celeste](https://x.com/MaddyThorson/status/1238338574220546049) | Medir coyote time e buffer em segundos e manter o comando até a primeira oportunidade válida. |
| [Fighting With Data, Ubisoft na GDC](https://www.gdcvault.com/play/1026999/Fighting-with-Data-Learnings-from) | Parametrizar antecipação, janela ativa, recuperação e cancelamentos por golpe. |
| [Evolving Combat in God of War, Mihir Sheth na GDC](https://media.gdcvault.com/gdc2019/presentations/Sheth_Mihir_EvolvingCombat.pdf#page=41) | Distribuir dois tokens por proximidade, posição em relação à câmera, alvo travado e tempo de espera. |
| [Powerful and Effective Animation, Mariel Cartwright na GDC](https://media.gdcvault.com/gdcchina14/presentations/833784_MarielCartwright_PowerfulAndEffective_EN.pdf#page=30) | Diferenciar a duração da pausa de impacto e a reação por golpe. |
| [Procedural Animation Bootcamp, David Rosen na GDC](https://www.gdcvault.com/play/1020583/Animasyon-Bootcamp-An-Indie-Approach) | Reaproveitar o esqueleto e compor inclinação, impulso, antecipação e recuperação em poses procedurais. |
| [Rapier, controlador cinemático](https://rapier.rs/docs/user_guides/javascript/character_controller/) e [consultas espaciais](https://www.rapier.rs/docs/user_guides/javascript/scene_queries/) | Usar a mesma geometria de colisão para personagem, câmera, visibilidade e superfícies. |
| [Fix Your Timestep, Glenn Fiedler](https://gafferongames.com/post/fix_your_timestep/) | Manter simulação fixa a 60 Hz e renderização interpolada. Medir FPS separadamente. |
| [Game Programming Patterns, Robert Nystrom](https://github.com/munificent/game-programming-patterns/blob/master/book/optimization-patterns.markdown) e [WebGL, MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) | Reaproveitar efeitos e projéteis e agrupar componentes repetidos do distrito. |
| [PannerNode, MDN](https://developer.mozilla.org/en-US/docs/Web/API/PannerNode) | Usar posição e distância para situar ameaças e distinguir avisos do som da interface. |

## Ordem de entrega

1. Corrigir o spawn, centralizar o ajuste de movimentação, preservar a resposta dos comandos e melhorar câmera e colisão.
2. Dar identidade aos golpes e aos inimigos, implementar estilo, ameaças telegrafadas, postura e janelas de resposta.
3. Construir um distrito industrial original com marcos, sinalização, duas alturas de circulação e um segredo.
4. Fechar a Rota do Sinal com tutorial em jogo, encontro de três arquétipos, chefe, checkpoint, recorde e tela de resultado. Manter a arena infinita.
5. Verificar o fluxo em navegador, revisar capturas e medir o custo do renderizador. Usar os resultados para delimitar a próxima região.

## Procedência

O modelo GLB do Chico veio do HTML fornecido para este projeto. Autoria e licença para distribuir o modelo publicamente ficam a confirmar. O MP3 e a marca anteriores permanecem arquivados no código-fonte. O build usa uma trilha sintetizada em tempo real, um ícone original e as fontes do sistema. O distrito, a sinalização, os acessórios dos inimigos, as texturas geradas e a interface foram criados no projeto.

## Entrega do recorte jogável

| Fase | Implementação | Arquivos principais | Pendências para expansão |
| --- | --- | --- | --- |
| 1. Fundação | Arena com nove spawns, ajuste central de parkour, coyote time, buffer, salto variável, dash direcional, vault, slide, rolamento, mira e câmera com colisão. | `movement.ts`, `player.js`, `physics.ts`, `camera.js`, `controls.ts` | Sessões de jogo presencial para calibrar tempos, cancelamentos e sensibilidade. |
| 2. Gameplay | Golpes com dados de dano, alcance, startup, fase ativa, recuperação, cancelamento e hitstop. Estilo D–SSS com penalidade por repetição. Caçador, guardião e atirador com papéis, aviso e coordenação próprios. | `attacks.ts`, `enemies.js`, `enemy-archetypes.ts`, `style.ts`, `rig.js`, `effects.js` | Brutamontes, assassino e elite em encontros que deem função a cada um. |
| 3. Mundo | Distrito industrial com fundição, pátio, marcos, passarela, rota de contêineres e estação de rádio. Instanciamento de elementos repetidos, texturas e sinalização próprias. | `district.ts`, `scenery.ts` | Demais distritos e suas conexões. |
| 4. Experiência | Rota do Sinal com tutorial, fita opcional, save de checkpoint, recordes, recompensa de dash, treinamento infinito e Operador de Rádio em duas fases. | `arena.js`, `mission.js`, `progress.ts` | Campanha com missões adicionais, desafios independentes e mais chefes. |
| 5. Acabamento | Menu com os dois modos, HUD, pausa, resultado, remapeamento, gamepad, intensidade de movimento, CRT opcional, áudio sintético adaptativo e ajuste automático de desempenho. | `index.html`, `src/ui/`, `main.js`, `settings.ts`, `audio.js`, `src/engine/`, `test/game.test.mjs` | Validação com controles físicos, máquinas variadas e preparação da distribuição. |

## Desempenho medido

Build de produção, Chromium sem interface, ANGLE com Vulkan no Intel Raptor Lake-P e janela de 1280 × 760. Foram coletados 150 intervalos de quadro por modo após 45 quadros de aquecimento. A resolução interna da cena e o tamanho do canvas de saída são ajustados separadamente.

| Cenário testado | FPS médio | p95 do intervalo de quadro | Canvas de saída |
| --- | ---: | ---: | ---: |
| Início da Rota do Sinal | 60,0 | 16,8 ms | 1280 × 760 |
| Arena livre com IA ativa | 60,0 | 16,8 ms | 1049 × 623 |

O caminho de software do Chromium apresentou intervalos maiores, inclusive após o ajuste automático. A medida com a GPU Intel descreve esta máquina, nesta resolução e nestes trechos de jogo.

## Verificação da entrega

- `npm test` passou em cinco testes. Cobrem estilo, migração de atalhos, persistência, estrutura do distrito e janelas de golpes.
- `npm run typecheck` e `npm run build` passaram.
- No Chromium, o fluxo automatizado verificou menu, remapeamento, pausa, retomada, CRT e carregamento de GLB e WebAssembly.
- O teste de integração usou entradas reais no navegador e posições controladas em trechos da rota. Passou pelo vault, pela placa de impulso, pela fita opcional, pelos três encontros, pelo checkpoint após recarregar a página, pelas duas fases do Operador, pela conclusão e pelo desbloqueio persistente.
- A arena iniciou com nove inimigos. O teste acionou movimento, salto e pausa com um gamepad padrão simulado. A avaliação com controles físicos e a sessão completa de balanceamento humano ficam para a próxima rodada.
