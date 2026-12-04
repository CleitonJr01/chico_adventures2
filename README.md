# Chico Adventures 2 · Campanha do Sinal

Jogo de ação e parkour em terceira pessoa com visual BIT. Chico percorre quatro regiões para restabelecer a rede do bairro.

## Jogar

Use Node.js 20.19+ na linha 20, ou 22.12+.

```sh
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite em um navegador com WebGL 2.

| Fase | Percurso | Chefe |
| --- | --- | --- |
| Distrito do Sinal | Cais, estamparia, silos e bairro das fornalhas | Operador de Rádio |
| Metrô Afogado | Viaduto de carga, aterro leste, reservatórios e dique oeste | Toupeira de Ferro |
| Telhados da Feira | Galerias aéreas, camelódromo, letreiros e pátio da madrugada | Regente de Néon |
| Praça da Manutenção | Subestações, adutora, aqueduto e bairro de serviço | Zeladora do Núcleo |

Cada rota principal tem dois percursos pelos bairros externos, três encontros antes do chefe e quatro checkpoints. As bordas pintadas indicam as plataformas de parkour. O marcador mostra distância, desnível e direção, inclusive quando o objetivo está fora da tela.

Cada vitória libera a fase seguinte. Duas fases iniciais da campanha liberam dash extra e parry refletor. Concluir os Telhados da Feira libera a recuperação de uma carga de dash ao executar uma defesa perfeita no ar. O menu permite retomar um checkpoint ou repetir uma fase liberada. A Arena Livre distribui 33 inimigos de nove tipos pelo centro, ruas e telhados do Distrito. Eles reaparecem no próprio setor quando o jogador se afasta.

## Controles

| Ação | Teclado e mouse | Controle padrão |
| --- | --- | --- |
| Mover e girar a câmera | WASD e mouse ou setas | Analógicos esquerdo e direito |
| Pular de novo no ar ou saltar da parede | Espaço | A |
| Esquivar ou rolar perto da aterrissagem | C | B |
| Atacar | J ou clique esquerdo | X |
| Golpe forte ou carregado | K ou botão direito, solte para atacar | Y |
| Aparar | R | LT |
| Fixar e trocar de alvo | Q e E | LB e Back |
| Dash e slide / grind | Shift e Ctrl | RB e RT |
| Conversar, ativar impulso ou pegar item | F | Clique no analógico direito |
| Pausar | Esc | Start |
| Trocar de fase no menu principal | Seletor Fase | Direcional ← / → |

Para entrar em grind, aproxime-se de um corrimão verde na direção dele e acione o deslize. Pule com uma direção lateral para mirar em outra plataforma, dê dash ou ataque para sair. Os impulsionadores azuis são acionados com o comando de interação. As células verdes restauram uma carga de dash. O dash consome a mesma reserva no chão e no ar. São duas cargas, com uma terceira desbloqueável. Cada carga leva 0,8 segundo no chão para voltar, com um intervalo mínimo de 0,34 segundo entre impulsos.

Aperte o próximo golpe durante a animação para preparar a continuação. Acertos e ataques bloqueados pela guarda permitem encadear até quatro golpes. No ar, são até três antes de pousar. Finalizadores e sequências completas exigem pelo menos 0,34 segundo desde o fim da janela de impacto, contando a própria animação. Um golpe no vazio exige 0,11 segundo além da animação. O HUD mostra quando o ataque está em recuperação. É possível se reposicionar e defender nesse intervalo. Um parry certeiro ou uma esquiva perfeita encurta a espera e dá bônus no primeiro acerto seguinte.

O modo retrô começa em 360p com dithering e CRT. F2 alterna CRT, F3 alterna a resolução retrô e F4 alterna a paleta. O menu permite ajustar som, câmera e efeitos e remapear o teclado.

## Desenvolvimento

```sh
npm test
npm run typecheck
npm run build
npm run preview
```

O jogo usa Three.js, WebGL 2 e Rapier em passos de 60 Hz. Checkpoints, recordes e habilidades ficam no armazenamento local do navegador.

Os assets são reproduzíveis com `python3 scripts/make-cast.py` e `python3 scripts/make-score.py`. A trilha também requer FFmpeg para a geração. Para jogar, os arquivos já estão no repositório.

Veja [referências, arquitetura, verificação e comparação visual](docs/campanha.md), a [auditoria da primeira versão do Distrito do Sinal](docs/overhaul.md) e a [revisão dos dois briefings item por item](docs/revisao.md).
