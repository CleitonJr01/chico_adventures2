# Campanha do Sinal

## Antes e depois

A versão anterior terminava no Distrito do Sinal. A câmera, a física a 60 Hz, a mira travada e a arena de treino foram aproveitadas. O encerramento do Distrito agora libera o Metrô Afogado, seguido dos Telhados da Feira e da Praça da Manutenção. Cada fase tem objetivos, encontro, save, segredo, diálogo, chefe, recorde e saída próprios.

O Chico voltou a usar a malha original, com a jaqueta azul, os óculos e a textura pixelada do HTML. Caçador, Guardião e Atirador foram reconstruídos a partir do inimigo original com capuz, chifres, cachecol e olhos luminosos. O GLB de elenco continua fornecendo NPCs, chefes e os outros inimigos. O preset visual volta ao alvo de 360p com CRT e dithering, com alternância independente em F2, F3 e F4.

Cada região tem uma rota lateral que leva a um segredo. A rota principal agora também percorre dois setores externos antes do chefe, com edifícios, ruas de serviço, rampas, cadeias de telhados e corrimãos. Os raios jogáveis foram de 90–96 para 160–168 unidades nesta expansão. Dois novos pátios de combate e dois checkpoints externos por capítulo dividem a travessia. O HUD indica o progresso da fase e mostra distância e desnível até o próximo objetivo.

Na fundição, o trajeto percorre a estamparia, os silos e o bairro das fornalhas. No metrô, o viaduto e o aterro são ligados a reservatórios e a um dique. A Feira passa pelo camelódromo e pelos telhados do distrito de letreiros. Na Praça, a volta passa pelo reservatório, pelo aqueduto e pelo bairro de serviço.

A trilha inclui um tema de menu, um de exploração, dois de chefes e quatro músicas da rádio. A cidade e os chefes têm camadas sincronizadas que reagem ao combate, ao estilo e ao parkour. O jogo faz uma transição gradual para o tema de chefe e retoma a faixa da fase após o confronto. Vitória, derrota e segredo têm vinhetas próprias.

Cada região tem uma ambiência original em loop de 12 s. Fundição, estação, feira e núcleo misturam máquinas, goteiras, vento e ruído elétrico de maneiras diferentes. Esse som usa o volume de efeitos e recua durante o combate.

## Chefes e recompensas

| Região | Padrão característico | Recompensa |
| --- | --- | --- |
| Distrito do Sinal | Operador com pulso saltável, investida e rajada em duas fases | Uma carga adicional de dash |
| Metrô Afogado | Toupeira com fendas em faixas, esmagamento e abertura de múltiplas faixas na segunda fase | Parry que devolve projéteis |
| Telhados da Feira | Regente com pontos de queda, investidas e círculos sequenciais na segunda fase | Defesa perfeita no ar recupera uma carga |
| Praça da Manutenção | Zeladora alterna cruz, pulso e rajada, com três fases e sequência mais rápida no fim | Conclusão e recorde individual da fase |

Lia, Dora e Nox têm silhuetas, textos e missões opcionais ligados a um objeto escondido em cada região. Conversar e entregar o objeto dá estilo e recupera vida. A Arena Livre povoa o Distrito com 33 inimigos de nove tipos. O besouro protege a postura e produz uma onda, o lagarto avança de salto e o vulto alterna tiro e rajada. Impulsionadores, células de dash e dois easter eggs por fase ocupam telhados e ruas.

## Decisões aplicadas a partir da pesquisa

- O arquivo do elenco usa uma malha skinned por personagem. As instâncias clonam seus esqueletos para permitir poses independentes quando há vários inimigos em cena. A geometria compartilhada permanece carregada durante a troca de região. [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html) · [Three.js SkeletonUtils](https://threejs.org/docs/pages/module-SkeletonUtils) · [Formato de exportação glTF no Blender](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html)
- As rampas visuais têm casco convexo e a câmera continua usando consultas espaciais. O grind usa a linha do corrimão, mantém velocidade na saída e verifica se o caminho em frente está livre. [Colisores no Rapier](https://www.rapier.rs/docs/user_guides/javascript/colliders/) · [Consultas espaciais no Rapier](https://www.rapier.rs/docs/user_guides/javascript/scene_queries/)
- Chefes apresentam a área de perigo antes do dano. As fases mudam a sequência e a geometria dos padrões, com janelas para reagir ou avançar. [Boss Up, Itay Keren na GDC](https://media.gdcvault.com/gdc2018/presentations/Keren_Itay_BossUp.pdf#page=105) · [Fighting With Data na GDC](https://www.gdcvault.com/play/1026999/Fighting-with-Data-Learnings-from)
- Os saltos encadeiam com parede, dash e ataque com uma pose distinta para impulso, saída da parede e aterrissagem. O grind pode terminar em golpe, pulo ou dash. [Pseudoregalia](https://store.steampowered.com/app/2365810/Pseudoregalia/) · [Bomb Rush Cyberfunk](https://store.steampowered.com/app/1353230/Bomb_Rush_Cyberfunk/) · [Procedural Animation Bootcamp, David Rosen na GDC](https://www.gdcvault.com/play/1020583/Animasyon-Bootcamp-An-Indie-Approach)
- As camadas Ogg compartilham o relógio do contexto de áudio. Os ganhos têm transições curvas para manter a música contínua entre rua e combate. [Áudio para jogos web](https://developer.mozilla.org/en-US/docs/Games/Techniques/Audio_for_Web_Games) · [Agendamento de fontes de áudio](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start)
- A trilha trabalha motivos curtos e reconhecíveis, temas distintos por área e adaptação à ação. [Manami Matsumae e Mega Man](https://news.capcomusa.com/lets/browse/mega-man-1-ost-now-on-capcom-store) · [Game Freak e HarmoKnight](https://www.nintendo.com/en-gb/Iwata-Asks/Iwata-Asks-HarmoKnight/HarmoKnight/2-Simple-Controls-Deep-Gameplay/2-Simple-Controls-Deep-Gameplay-722796.html) · [Darren Korb e a música de Hades](https://lawson.media/shows/gameplay/episodes/hades-game-music-sound-design-darren-korb-supergiant-games)

## Arquivos

- Campanha, objetivos e saves em `src/game/campaign.ts`, `mission.js`, `progress.ts` e `arena.js`.
- Colisores, cenário e percursos em `physics.ts`, `scenery.ts`, `parkour-layouts.ts`, `parkour-landmarks.ts` e `street-props.ts`.
- Elenco, animação e efeitos em `src/assets/chico.glb`, `src/assets/elenco.glb`, `rig.js`, `hooded-rig.js`, `character-performance.js` e `sound-effects.js`.
- Combate e parkour em `player.js`, `attacks.ts`, `enemies.js`, `enemy-archetypes.ts` e `hazards.js`.
- Trilha e efeitos sonoros em `src/assets/sound/`, `scripts/audio/`, `sound-effects.js`, `soundtrack.js` e `audio.js`.

Os geradores foram produzidos no projeto. A build usa o logotipo e o modelo do Chico fornecidos no HTML original, os novos arranjos e os modelos de cenário próprios do projeto.

## Validação

Na rodada de combate, o Chromium confirmou os três ataques com o botão direito, a população de 33 inimigos da Arena Livre, o reaparecimento no próprio setor e o funcionamento dos nove impulsionadores. O teste instrumentado também concluiu novamente as quatro fases e os chefes mais resistentes. O resultado verifica a progressão e as mecânicas com entradas controladas.

Na expansão dos bairros, os dez testes automatizados e a build passaram. No Chromium, o teste de progressão concluiu as quatro fases, os doze encontros antes dos chefes, as transições dos chefes e a retomada em checkpoints externos. O roteiro posicionou o Chico nos objetivos e aproximou os alvos para testar o combate e a progressão. Testes separados usaram o controlador e a física do jogo para percorrer trechos de telhados, rampas, ruas e corrimãos nas quatro fases.

Os testes automatizados cobrem pontuação, migração dos controles, preferências retrô, cargas de dash, persistência, dados da campanha, janelas de combate e estrutura do GLB de elenco. O roteiro automatizado de navegador usa ações reais para conversar, atacar, aparar e fazer grind. Algumas chegadas a objetivos usam posicionamento controlado para verificar as transições antes e depois de cada encontro. Os tempos da rota nesse roteiro servem para verificar a persistência e a interface.

Os quatro percursos laterais foram simulados no Chromium a partir de suas posições iniciais reais, com 19 travessias entre plataformas, quatro segredos e os quatro grinds principais. No cânion do Distrito, o teste também encadeou corrida e salto de parede. O teste usou o controlador do jogo e a física Rapier. No Distrito, uma segunda rodada acionou o controle simulado e o teclado pelos eventos normais da página até o fim do corrimão do guindaste. Um teste separado conferiu as duas cargas de dash compartilhadas, o tempo entre impulsos, a recarga em solo e a terceira carga após o desbloqueio.

As seis faixas foram verificadas no navegador. As camadas de energia têm a mesma contagem de amostras de suas faixas-base e as misturas decodificadas ficaram abaixo de 0 dBFS nos níveis usados pelo jogo.

O roteiro final percorreu as quatro fases até seus resultados. Verificou parry, grind, os segredos e as entregas aos NPCs, a abertura dos capítulos, a restauração do checkpoint após recarregar na Praça e as duas habilidades entre capítulos. Os quatro chefes passaram por suas mudanças de fase, incluindo as três da Zeladora. A build de produção abriu a rota inicial e a Arena Livre com captura de mouse e carregou o GLB, o WebAssembly e os arquivos Ogg no navegador.

No confronto ativo com a Zeladora, uma amostra de 120 quadros registrou média de 60 FPS e p95 de 16,8 ms. O Chromium usou a GPU Intel Raptor Lake-P via ANGLE/Vulkan a 1280 × 760. O teste mede este computador e o trecho registrado. Sessões com jogadores, mixagem em dispositivos variados, controles físicos, dublagem e validação em outros navegadores ficam para a próxima rodada.
