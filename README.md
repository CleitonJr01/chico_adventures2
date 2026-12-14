# Chico Origens

Jogo de ação e parkour em terceira pessoa com visual BIT. ChicoNerd percorre quatro regiões para restabelecer a rede do bairro.

## Jogar

Use Node.js 20.19+ na linha 20, ou 22.12+.

```sh
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite em um navegador com WebGL 2.

Na primeira partida, **Jogar** começa na casa do Chico com o prólogo 3D e um duelo tutorial com Levi Feras. Avance as falas com **Enter**, **F** ou **A** no controle. Siga as teclas na tela para escapar pela janela com Nami. Para repetir a abertura, use **Campanha → Rever prólogo**.

Na **Baixa do Sinal**, atravesse a praça por baixo, suba pela rampa ou pelas escadas e conecte os telhados pelas passarelas e corrimãos. Aperte **F** perto de uma escada amarela e use frente ou trás para subir ou descer. O nome da loja no HUD indica que você pode consultar a vitrine com **F**.

Pedestres e veículos circulam pela Baixa e por outros nove bairros ligados por ruas e calçadas. Explore a Praça do Cacau, atravesse os telhados e encontre as oito lagostas escondidas em pontos de parkour. Cada descoberta rende fichas para gastar nos balcões de **Cacau na Chapa** ou **Pique da Baixa**. Use **F** para consultar o preço.

| Fase | Percurso | Chefe |
| --- | --- | --- |
| Distrito do Sinal | Cais, estamparia, silos e bairro das fornalhas | Operador de Rádio |
| Metrô Afogado | Viaduto de carga, aterro leste, reservatórios e dique oeste | Toupeira de Ferro |
| Telhados da Feira | Galerias aéreas, camelódromo, letreiros e pátio da madrugada | Regente de Néon |
| Praça da Manutenção | Subestações, adutora, aqueduto e bairro de serviço | Zeladora do Núcleo |

Cada rota principal tem dois percursos pelos bairros externos, três encontros antes do chefe e quatro checkpoints. As bordas pintadas indicam as plataformas de parkour. O marcador mostra distância, desnível e direção, inclusive quando o objetivo está fora da tela.

Cada vitória libera a fase seguinte. Duas fases iniciais da campanha liberam dash extra e parry refletor. Concluir os Telhados da Feira libera a recuperação de uma carga de dash ao executar uma defesa perfeita no ar. O menu permite retomar um checkpoint ou repetir uma fase liberada.

As ruas e calçadas conectam os bairros em cada mapa. Procure as rampas, escadas, passarelas e corrimãos nos lotes entre os prédios. A iluminação avança durante o jogo e completa um ciclo de dia, tarde e noite a cada seis minutos. À noite, postes e janelas se acendem. Os guias da campanha conversam com ChicoNerd usando um retrato por fala.

## Celular do ChicoNerd

Pressione **Esc** ou **Start** no controle para abrir o celular. **Salvar** registra o último ponto seguro da exploração ou da campanha. Na Arena, salva o início da onda atual com as cartas e os itens obtidos. Abra **Continuar** no título e escolha o modo para retomar. Em **Opções**, você acessa os mesmos ajustes do menu principal. **Sair** pede confirmação antes de voltar ao título.

O **Rádio** já vem com quatro faixas de som retrô. Em **Adicionar músicas**, você também pode escolher arquivos no dispositivo. As importações ficam neste navegador. O rádio usa o volume de música do jogo e suspende a trilha da fase enquanto toca. Você pode fechar o celular e seguir jogando com o rádio ligado.

## Arena Livre

Escolha um dos quatro mapas no menu **Arena livre**. Cada partida roguelike tem seis ondas com setores, criaturas e suprimentos sorteados. Entre a terceira e a quinta onda, dois desafios alteram a resistência, a agressividade ou a velocidade dos inimigos. Enfrente o chefe do mapa na sexta onda. Ao morrer, as melhorias e os itens se perdem. **Jogar outra partida** sorteia uma nova semente e **Repetir semente** permite tentar o mesmo sorteio. **Trocar mapa** no celular começa outra partida.

Escolha uma de três cartas ao terminar cada uma das cinco primeiras ondas. As 11 cartas melhoram dano, proteção ou mobilidade e podem conceder cura ou itens. Entre ondas, as cargas de dash voltam e Chico recupera 6 de vida, além da cura de certas cartas.

As primeiras duas cápsulas chegam após 15 segundos de jogo. Outras remessas chegam a cada minuto de combate. O aviso informa os itens, a direção e se caíram na rua ou no telhado. Siga o marcador dourado até a cápsula mais próxima. Cada cápsula fica no mapa por 2 min 30 s ou até ser coletada. Use **F** para guardar, **V** para trocar o item selecionado e **G** para usar. A bolsa tem três espaços, compartilhados com itens das cartas.

| Item | Efeito |
| --- | --- |
| Mola de Salto | Dá impulso para alcançar um telhado ou corrigir a trajetória no ar |
| Turbina de Rua | Acelera a corrida no chão e dá embalo para deslizar ou pular |
| Placa de Impacto | Absorve um ataque durante os 10 segundos seguintes |
| Kit de Campo | Recupera 35 de vida |
| Bobina de Choque | Interrompe criaturas próximas e abre uma brecha no chefe |

No ar, toque **T** para fazer a pose Abre-Asas. Use **T + frente** para Mergulho, **T + trás** para Tesoura e **T + esquerda ou direita** para Travessa. Dá para emendar duas poses diferentes por salto. Pouse com embalo para pontuar e use o rolamento em quedas fortes. Sair de um deslize, parede ou corrimão dá pontos extras. Com a carta **Circuito Acrobático**, pousar uma dupla após uma dessas saídas recupera uma carga de dash.

## Controles

| Ação | Teclado e mouse | Controle padrão |
| --- | --- | --- |
| Mover | WASD | Analógico esquerdo |
| Girar a câmera | Segure o botão direito e mova o mouse | Analógico direito |
| Andar | Alt e WASD | Inclinar levemente o analógico esquerdo |
| Pular de novo no ar ou saltar da parede | Espaço | A |
| Esquiva direcional | C e uma direção | B e analógico esquerdo |
| Rolamento após uma queda alta | C ou Ctrl antes de pousar | B ou RT antes de pousar |
| Atacar | J ou clique esquerdo | X |
| Golpe forte ou carregado | K, solte para atacar | Y |
| Aparar | R | LT |
| Fixar e trocar de alvo | Q e E | LB e Back |
| Dash | Shift | RB |
| Deslizar ou entrar em grind | Ctrl | RT |
| Conversar, escalar, ativar impulso ou pegar item | F | Clique no analógico direito |
| Fazer uma manobra na exploração ou na Arena | T e direção | Clique no analógico esquerdo e direção |
| Usar o item selecionado na Arena | G | Direcional ↓ |
| Trocar o item selecionado na Arena | V | Direcional ↑ |
| Abrir ou guardar o celular | Esc | Start |
| Avançar diálogo | Enter ou F | A ou clique no analógico direito |
| Trocar de fase no menu principal | Seletor Fase | Direcional ← / → |

Corra e acione o deslize para aproveitar o embalo. Pule durante o deslize para manter a velocidade no ar ou use um ataque leve para dar uma rasteira na direção do movimento. Alinhe o deslize ao corrimão verde para emendar um grind. No corrimão, pule com uma direção lateral para alcançar outra plataforma, dê dash ou ataque para sair.

Aproxime-se de uma parede no ar para correr na lateral e pressione **Espaço** para se lançar para longe. Quando Chico agarrar uma borda, pressione **Espaço** para subir ou **Ctrl** para soltar. Você pode ligar o recentramento automático da câmera e ajustar a intensidade do impacto separadamente.

Os cabos dourados ligam telhados e setores nos quatro mapas. Aproxime-se na direção do cabo e aperte **Ctrl** ou **RT** para surfar. O Chico acelera na descida e carrega o embalo ao saltar. Use o salto, o dash ou um ataque para sair antes do fim do cabo.

Os impulsionadores azuis são acionados com o comando de interação. As células verdes restauram uma carga de dash. O dash consome a mesma reserva no chão e no ar. São duas cargas, com uma terceira desbloqueável. Cada carga leva 0,8 segundo no chão para voltar, com um intervalo mínimo de 0,34 segundo entre impulsos.

Aperte o próximo golpe durante a animação para preparar a continuação. Acertos e ataques bloqueados pela guarda permitem encadear até quatro golpes. No ar, são até três antes de pousar. Finalizadores e sequências completas exigem pelo menos 0,34 segundo desde o fim da janela de impacto, contando a própria animação. Um golpe no vazio exige 0,11 segundo além da animação. O HUD mostra quando o ataque está em recuperação. É possível se reposicionar e defender nesse intervalo.

A esquiva respeita a direção do comando e mantém o inimigo fixado como alvo. Com o direcional neutro, Chico recua. Esquive logo antes do impacto ou acerte o parry para encurtar a espera e ganhar bônus no primeiro acerto do revide.

O modo retrô começa em 360p com dithering e CRT. F2 alterna CRT, F3 alterna a resolução retrô e F4 alterna a paleta. O menu permite ajustar som, câmera e efeitos e remapear o teclado.

## Desenvolvimento

```sh
npm test
npm run typecheck
npm run build
npm run preview
```

O jogo usa Three.js, WebGL 2 e Rapier em passos de 60 Hz. Checkpoints, recordes e habilidades ficam no armazenamento local do navegador.

A Baixa do Sinal usa como referências o encadeamento de manobras de [Bomb Rush Cyberfunk](https://www.youtube.com/watch?v=r-cE0PK9TeQ), a cultura visual de [Jet Set Radio](https://www.segasammy.co.jp/cms/wp-content/uploads/pdf/en/ir/20231208_legacy_e.pdf), as ações contextuais de [Mirror’s Edge Catalyst](https://www.ea.com/amp/news/movement-in-mirrors-edge-catalyst-the-basics) e as linhas alternativas de [Sunset Overdrive](https://news.xbox.com/en-us/2014/05/08/games-sunset-overdrive-preview/).

As rotas que combinam deslizes e saltos de *Titanfall 2*, os ataques que aproveitam o embalo em *Mirror’s Edge Catalyst* e o revide após a defesa no tempo certo de *Sifu* serviram de referência para a movimentação e o combate. [Titanfall 2](https://blog.playstation.com/2016/10/26/titanfall-2-out-friday-14-tips-to-refine-your-titan-technique/) · [Mirror’s Edge Catalyst](https://www.ea.com/amp/news/master-the-combat-of-mirrors-edge-catalyst) · [Sifu](https://blog.playstation.com/2022/02/07/sifu-out-tomorrow-developer-tips-to-survive-your-journey/).

Os assets são reproduzíveis com `python3 scripts/make-cast.py` e `python3 scripts/make-score.py`. A trilha usa FFmpeg. Para reproduzir a masterização das faixas principais, aponte `CHICO_SC4_PLUGIN` para o arquivo `sc4_1882.so` do plugin LADSPA SC4. Para jogar, os arquivos de áudio já estão no repositório.

Na Arena, a música parte do tema do mapa e alterna com uma faixa compatível. Parkour e combate acrescentam percussão ao arranjo. Ao fim de um chefe, o tema do mapa volta de onde parou.

Veja [referências, arquitetura, verificação e comparação visual](docs/campanha.md), a [auditoria da primeira versão do Distrito do Sinal](docs/overhaul.md) e a [revisão dos dois briefings item por item](docs/revisao.md).
