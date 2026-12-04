# Chico Adventures 2 · Revisão dos dois briefings

Este relatório registra a entrega anterior à recuperação da identidade visual e à expansão de parkour. A versão atual está descrita em [Campanha do Sinal](campanha.md).

A campanha saiu de uma arena infinita para quatro fases com chefes, segredos, checkpoints e recordes. O visual passou do piso xadrez e do elenco composto por peças simples para um elenco autoral articulado e regiões com sinalização e paletas próprias. As seções abaixo registram a cobertura do código e os limites da validação.

## Reformulação artística e de gameplay

| Item | Entrega | O que falta |
| --- | --- | --- |
| 1. Modelos 3D | GLB com 14 personagens e 13 juntas por personagem. Inclui Chico, seis inimigos, Lia, Dora, Nox e os quatro chefes. O cenário tem props próprios como vagão, barracas, dutos, placas, jardineiras e reator. | Parte da arquitetura, das plataformas e dos objetos interativos ainda usa blocos modulares. A substituição integral dos modelos de cenário segue parcial. |
| 2. Estética BIT | Low-poly, iluminação e névoa por região, sombras, resolução interna reduzida, dithering, paleta reduzida e CRT ajustável. As texturas do cenário usam filtragem pelo texel mais próximo na ampliação. | A legibilidade em baixa resolução e monitores variados ainda precisa de avaliação. |
| 3. Animações | Poses articuladas em tempo real para idle, locomoção, frenagem, saltos, parede, escalada, slide, dashes, esquiva, golpes, finalização e dano. Inclinação, antecipação e recuperação são misturadas no esqueleto. | Algumas ações compartilham partes da pose. O acabamento de cada transição e o conjunto de clipes autorados individualmente seguem parciais. |
| 4. Combate | Buffer, combos ramificados, janelas de cancelamento, golpes contextuais, launcher, perseguição aérea, carga, esquiva perfeita, parry, contra-ataque, postura, finalização e hitstop. | A consistência de todos os encadeamentos e o balanceamento entre inimigos ainda precisam de sessões de jogo humano. |
| 5. Parkour | Aceleração, frenagem, controle aéreo, salto variável, coyote time, buffer, wall run, wall jump, vault, mantle, slide, rolagem, rampas, grind, impulso e dash. Ataques entram em estados aéreos, de parede e de grind. | A cobertura com comandos normais é concentrada no começo do Distrito. Linhas alternativas e combinações mais longas em todas as regiões ainda precisam de teste. |
| 6. NPCs e mundo vivo | Lia, Dora e Nox têm modelos, papéis, falas e pedidos ligados à região. Investigar e recuperar o objeto dá pontos de estilo e restaura vida. | Comércio, rivais com interações próprias e rotinas de habitantes seguem pendentes. As missões opcionais repetem a estrutura de buscar e entregar. |
| 7. Trilha original | Oito camadas sincronizadas em Ogg. A base cobre exploração e combate normal. Menu, parkour, combate intenso e chefes têm linhas próprias. Segredo, vitória e derrota disparam vinhetas. | As regiões compartilham a mesma composição-base e os chefes compartilham um motivo. A música de segredo cobre a descoberta. Uma faixa contínua para a área secreta e a avaliação auditiva da mixagem seguem pendentes. |
| 8. Som | Passos em metal e concreto, variações de frequência, golpes e movimentos com camadas, alertas, impacto, parry e esquiva perfeita. Ameaças usam panorâmica estéreo e atenuação por distância. Cada mapa tem uma ambiência em loop que recua durante o combate. | Vocalizações e múltiplas amostras gravadas seguem pendentes. |
| 9. Cenários | Rotas com barreiras, rampas, passarelas, telhados, interiores simples, sinais, grafites, dutos, segredos e pontos de referência. Metrô, feira e manutenção têm conjuntos de props próprios. | Arquitetura repetida, interiores mais elaborados e elementos ambientais animados seguem parciais. |
| 10. Acabamento audiovisual | Rastros, ecos de dash, partículas, ondas de choque, flashes, distorção analógica e impulsos de câmera. Golpes fortes e finalizações têm efeitos mais intensos. | Smear frames dedicados e efeitos próprios para cada patamar alto de combo seguem parciais. |
| 11. Pesquisa | Fontes oficiais do Three.js, Rapier, Blender e Web Audio, referências de jogos e apresentações da GDC embasam as decisões registradas no projeto. | A pesquisa e as decisões aplicadas estão em [Campanha do Sinal](campanha.md) e [Distrito do Sinal](overhaul.md). |
| 12. Execução | Assets e mecânicas integrados no jogo. A revisão acrescentou variações de trilha, ambiências, demarcações nas passarelas, filtragem de textura e seleção de fases pelo direcional do controle. | A cobertura de testes está registrada abaixo. |

## Briefing inicial de qualidade indie

| Item | Conferência |
| --- | --- |
| 1. Função | Código de jogo, arte, áudio, UI e verificação foram trabalhados no projeto. |
| 2. Pesquisa | Referências e efeitos no código foram documentados nas duas entregas. |
| 3. Auditoria | Foram identificados o spawn duplicado, a repetição dos inimigos, a falta de objetivos e a concentração de parâmetros em um único arquivo. Ambos os modos usam os spawns corrigidos. |
| 4. Visão criativa | A campanha é sobre restaurar a rede de um bairro, atravessando áreas industriais e comerciais com movimento acrobático e combate. |
| 5. Movimentação | Parâmetros centralizados em `movement.ts`. Mecânicas e cobertura indicadas na reformulação acima. |
| 6. Combate | Golpes têm alcance, dano, postura, antecipação, janela ativa e recuperação em `attacks.ts`. O controlador aplica buffer, cancelamentos e estados contextuais. |
| 7. Estilo | D a SSS. O sistema reduz pontos de golpes repetidos, perde medidor por dano ou inatividade e registra o pico da rota. |
| 8. Inimigos | Brutamontes, Caçador, Atirador, Guardião, Assassina e Elite. O diretor distribui tokens de ataque e os inimigos usam antecipação, ataques e recuperações próprios. Navegação e equilíbrio em todos os encontros ainda exigem sessões mais longas. |
| 9. Mapa | Os oito temas do plano aparecem agrupados em quatro mapas jogáveis. A ligação é pelo fim da fase e pelo menu. A conexão explorável entre as regiões e os atalhos de todas as zonas seguem parciais. |
| 10. Arte | Paletas distintas, textura e placas estilizadas, cores por vértice no elenco e CRT regulável. A arquitetura modular ainda é visível em alguns trechos. |
| 11. Personagens | Elenco autoral integrado e animações procedurais articuladas. A cobertura específica de poses e transições segue parcial. |
| 12. Câmera | Suavização, colisão, lock-on, troca de alvo, FOV dinâmico, antecipação de deslocamento, sensibilidade e redução de tremor. A leitura em coletivos de inimigos requer avaliação humana. |
| 13. Resposta e impacto | Hitstop, efeitos e áudio de acerto, postura, defesa e finalização estão ligados aos eventos de combate. A sensação de peso depende de playtest. |
| 14. Progressão | Objetivos guiados, quatro segredos, recordes, checkpoints, três habilidades e Arena Livre com nove inimigos. O cronômetro registra a rota inteira. Percursos cronometrados independentes e uma categoria de miniboss ainda faltam. |
| 15. Chefes | Operador de Rádio, Toupeira de Ferro, Regente de Néon e Zeladora do Núcleo. São nove etapas de combate ao somar as fases internas. Cada chefe tem padrões, avisos e janelas de reação. |
| 16. Interface | Menu, campanha e arena, seleção de fase, pausa, resultado, HUD de vida, estilo, objetivos e cargas de dash, tutorial e ajustes. Remapeamento de teclado e gamepad padrão. Menu dedicado para consultar as habilidades e teste de controle físico seguem pendentes. |
| 17. Áudio | Trilha dinâmica, ambiência própria por região e efeitos contextuais. A avaliação auditiva da mixagem segue pendente. |
| 18. Arquitetura | Three.js e WebGL 2, Rapier a 60 Hz com interpolação, pools de efeitos, instanciamento, carregamento assíncrono, descarte por região e resolução dinâmica. A medição só cobre um computador. |
| 19. Metodologia | Primeiro o recorte jogável do Distrito, seguido pela campanha de quatro capítulos e pela revisão do recorte em navegador. |
| 20. Regras | Código e assets originais integrados na build local. O modelo e a trilha herdados ficam no histórico da pasta de assets. |
| 21. Qualidade | Há evidência de resposta a comandos, colisão, progressão, estados de combate e tempo de quadro. Diversão, dificuldade, impacto percebido e consistência entre dispositivos ainda precisam de playtest. |
| 22. Execução | Diagnóstico, referências, alterações e comparação com o protótipo registrados no repositório. |

## Validação da revisão

| Teste | Resultado e cobertura |
| --- | --- |
| `npm test` e `npm run build` | Sete testes passaram. A tipagem e a geração da build de produção também passaram. Os testes incluem a estrutura dos 14 esqueletos do GLB, dados dos golpes e da campanha, controles, estilo e persistência. |
| Teclado, com leitura de telemetria | Do início do Distrito até o fim do primeiro encontro. Comandos normais acionaram a transposição da barreira, o impulso, a aterrissagem na passarela, a mira, o dash, a esquiva e os golpes. Os três inimigos foram derrotados e o objetivo avançou. |
| Campanha instrumentada no Chromium | Os quatro capítulos chegaram à tela de resultado. Foram conferidos diálogos, segredos, grind no Metrô, parry, habilidades, as nove etapas internas dos chefes, retomada do checkpoint na Praça, desbloqueios, tema de chefes e troca de ambiência. O roteiro usou posicionamento controlado, invulnerabilidade de teste e uma chamada direta para verificar o parry. |
| Build de produção no Chromium | Menu, início da rota e Arena Livre abriram com carregamento do GLB, Rapier WASM, trilha e ambiências. A Arena Livre iniciou com nove inimigos no teste instrumentado. |
| Direcional do controle simulado | Um recorde do Distrito foi preparado no armazenamento para liberar o Metrô. Esquerda e direita escolheram as fases liberadas. O botão A abriu o Metrô sem capturar o mouse. |
| Áudio por arquivo | FFprobe verificou oito camadas estéreo a 24 kHz com 548.571 amostras por canal, quatro loops ambientais de 12 s e três vinhetas de 2,08 s. As composições decodificam e as misturas musicais amostradas ficaram abaixo de 0 dBFS. |
| Tempo de quadro | Média de 60 FPS e p95 de 16,7 ms em 120 quadros com a Zeladora ativa. Chromium a 1280 × 760 com Intel Raptor Lake-P e ANGLE/Vulkan. |

A qualidade artística das animações, a mixagem em diferentes dispositivos, a dificuldade percebida e o jogo completo com entradas naturais continuam fora da cobertura desses testes.
