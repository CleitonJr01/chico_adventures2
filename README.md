# Chico Origens

Jogo de ação e parkour em terceira pessoa com visual BIT. Fuja de Levi Fera 007 e explore Itabuna City com ChicoNerd.

## Jogar

Use Node.js 20.19+ na linha 20, ou 22.12+.

```sh
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite em um navegador com WebGL 2.

Na primeira partida, **Jogar** começa na casa do Chico com o prólogo 3D e um duelo tutorial com Levi Feras. Avance as falas com **Enter**, **F** ou **A** no controle. Siga as teclas na tela para escapar pela janela com Nami. Depois da explosão, leve Nami até a escada marcada, aperte **F** e segure **W**. Use **Espaço** para subir se ficar pendurado. Pule o vão e pouse na laje marcada para concluir a fuga. Para repetir a abertura, use **Rever prólogo no menu principal**.

### Entregas na Rua da Rádio

No mundo aberto, procure os dois balcões na mesma calçada da posição inicial. O de **Cartas** fica perto do início, a oeste da Avenida do Cacau. Atravesse a avenida para chegar ao de **Pizzas**. Pressione **F** ou **R3** no balcão. Cada turno tem três destinos, com 125 segundos para cartas ou 145 para pizzas.

Siga o marcador e vire o Chico para o aro. Os pontos verdes indicam direção e alcance. Mantenha o arco livre de paredes e marquises e aperte **G** ou **↓** no direcional para lançar. A pizza tem menos alcance e faz uma curva mais alta. Em caso de erro, reposicione-se e tente de novo. O pagamento em fichas considera entregas, precisão e segundos restantes. Ao esgotar o tempo, as entregas concluídas ainda contam.

### Exploração

Em **Itabuna City**, atravesse a praça por baixo, suba pela rampa ou pelas escadas e conecte os telhados pelas passarelas e corrimãos. Aperte **F** perto de uma escada amarela e use frente ou trás para subir ou descer. O nome da loja no HUD indica que você pode consultar a vitrine com **F**.

Pedestres e veículos circulam pela Baixa e por outros nove bairros ligados por ruas e calçadas. Explore a Praça do Cacau, atravesse os telhados e encontre as oito lagostas escondidas em pontos de parkour. Cada descoberta rende fichas para gastar nos balcões de **Cacau na Chapa** ou **Pique da Baixa**. Use **F** para consultar o preço.

## Celular do ChicoNerd

Pressione **Esc** ou **Start** no controle para abrir o celular. **Salvar** registra o último ponto seguro da exploração. Use **Continuar** no título para retomá-la. Em **Opções**, você acessa os mesmos ajustes do menu principal. **Sair** pede confirmação antes de voltar ao título.

O **Rádio** já vem com quatro faixas de som retrô. Em **Adicionar músicas**, você também pode escolher arquivos no dispositivo. As importações ficam neste navegador. O rádio usa o volume de música do jogo e suspende a trilha da fase enquanto toca. Você pode fechar o celular e seguir jogando com o rádio ligado.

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
| Fazer uma manobra no ar | T e direção | Clique no analógico esquerdo e direção |
| Lançar carta ou pizza | G | Direcional ↓ |
| Abrir ou guardar o celular | Esc | Start |
| Avançar diálogo | Enter ou F | A ou clique no analógico direito |

Corra e acione o deslize para aproveitar o embalo. Pule durante o deslize para manter a velocidade no ar ou use um ataque leve para dar uma rasteira na direção do movimento. Alinhe o deslize ao corrimão verde para emendar um grind. No corrimão, pule com uma direção lateral para alcançar outra plataforma, dê dash ou ataque para sair.

Aproxime-se de uma parede no ar para correr na lateral e pressione **Espaço** para se lançar para longe. Quando Chico agarrar uma borda, pressione **Espaço** para subir ou **Ctrl** para soltar. Você pode ligar o recentramento automático da câmera e ajustar a intensidade do impacto separadamente.

Os cabos dourados ligam telhados e setores em Itabuna City. Aproxime-se na direção do cabo e aperte **Ctrl** ou **RT** para surfar. O Chico acelera na descida e carrega o embalo ao saltar. Use o salto, o dash ou um ataque para sair antes do fim do cabo.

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


Veja [referências, arquitetura, verificação e comparação visual](docs/campanha.md), a [auditoria da primeira versão do Distrito do Sinal](docs/overhaul.md) e a [revisão dos dois briefings item por item](docs/revisao.md).
