# Banco dos Imóveis V7

[Jogue no navegador](https://bancodosimoveis.pages.dev). [O treino em 3D](https://bancodosimoveis.pages.dev/treino) funciona sem conta e fica salvo no navegador. As partidas online exigem cadastro com e-mail e senha.

## Jogar com amigos

1. Selecione **Criar sala**. Escolha o prazo de cada turno e o número de rodadas.
2. Copie o link ou use **Convidar**. Para mandar convites por e-mail, confirme seu endereço no perfil. Quem abrir o link pode entrar com uma conta existente ou criar uma.
3. Inicie a partida quando todos entrarem. Cada sala aceita de duas a seis pessoas. Quem criou a sala pode remover um participante e impedir seu retorno.
4. Em **Regras automáticas**, defina a reserva de caixa, a direção preferida e as opções de compra e reforma por prazo vencido. Só você vê seus limites. O botão **Como jogar** explica as atrações, os aluguéis, as dívidas e a pontuação.
5. Abra **Minhas salas** para retomar o jogo. O perfil guarda os resultados, as pessoas com quem você jogou e os amigos que marcou com estrela.

Cada link contém o código de acesso de uma sala privada. Compartilhe-o apenas com os convidados. As partidas não têm valor monetário real.

## Explorar o arquipélago

A câmera em **3ª pessoa** segue o personagem. Arraste para girar e inclinar, aproxime com a roda do mouse ou com dois dedos e use **Centralizar câmera** para retomar o acompanhamento. No teclado, use as setas com o foco no mapa, Q e E para girar, + e − para o zoom e 0 para centralizar.

No **Raio-X**, escolha **Preço**, **Aluguel** ou **IPTU** para comparar valores. Abra **Mais** para localizar imóveis à venda, seus imóveis, donos, danos, hipotecas, o festival da vez, viagens, eventos ou jogadores. Só as casas que correspondem ao realce ficam coloridas. Toque em uma casa para abrir a ficha.

O mapa tem 36 casas e quatro bifurcações. Em condições normais, **Lançar dados** move o personagem de 2 a 12 casas. **Passeio** usa um só dado, de 1 a 6 casas, e dá R$ 25. Os botões mostram o alcance da próxima jogada, já com os efeitos ativos.

Quando chegar a uma bifurcação com passos disponíveis, toque na seta pintada no chão ou escolha a direção no painel. Você usa todos os passos em qualquer uma das pistas. Os números de imóveis à venda e de imóveis que cobram aluguel abrangem todo o trecho até a próxima praça.

| Direção | Tarifa | Até a mesma praça | Imóveis no trecho |
| --- | --- | --- | --- |
| Esquerda, via azul | Grátis | 6 passos | 4 |
| Direita, atalho rosa | R$ 43 ou um passe | 4 passos | 2 |

Com cinco passos, por exemplo, pela esquerda ainda falta um passo para a praça. Pela direita, você já escolhe o próximo caminho e tem um passo para gastar. O atalho antecipa o bônus de R$ 300 por volta. Se faltar dinheiro para a tarifa, a diferença vira dívida. O servidor registra só o trecho percorrido. Você pode fechar o jogo e decidir a próxima direção ao voltar, dentro do mesmo prazo.

A **Legenda** reúne os símbolos impressos no piso. A letra e a cor de cada imóvel identificam seu par, de A a L. Se uma pessoa mantiver os dois imóveis do par ativos, os aluguéis sobem 50%. S marca a saída, V indica viagem, + dá bônus, − cobra taxa e ? indica a mina. No Raio-X, os números de jogador acompanham a posição de cada pessoa em todos os filtros. Abra a lista de posições e selecione um nome para centralizar a câmera.

Seis casas oferecem viagens de barco, balão ou avião. O transporte deixa você em outro imóvel sem pagar bônus de volta. Na Mina de Ouro, você pode encontrar uma pepita ou ter despesas. A Festa da Colheita dá uma melhoria ou R$ 180. O festival itinerante aumenta o aluguel da ilha em 25% por duas rodadas e paga R$ 100 na primeira visita de cada pessoa a cada edição. Terminar uma jogada em cada uma das quatro ilhas completa o passaporte e rende R$ 240 uma vez.

O navegador carrega o módulo 3D ao abrir a partida. Se o dispositivo não tiver WebGL 2, o mapa simplificado mantém as mesmas decisões. Para reduzir animações, ative a preferência de movimento reduzido do aparelho.

## Som e música

Use o alto-falante para ajustar música e efeitos separadamente ou silenciar tudo. O navegador guarda as preferências neste aparelho. O som começa após uma interação e pausa com a aba em segundo plano. Os passos alternam entre os pés e mudam de timbre nas pontes de madeira.

A trilha acompanha a ilha em foco durante o percurso e ao consultar imóveis. O jogo sintetiza as quatro músicas originais e os efeitos no próprio navegador com a Web Audio API.

| Ilha | Tema | Ritmo |
| --- | --- | --- |
| Baía das Cores | Maré de Belém | Carimbó |
| Costa do Sol | Renda de sol | Baião |
| Ilha das Artes | Passeio entre arcos | Choro |
| Vale do Café | Varanda ao entardecer | Bossa nova |

## Atrações

Ao cair num imóvel livre, escolha **Comprar** ou **Passar**. Se passar ou não tiver saldo suficiente, o imóvel continua à venda. Cada um dos 24 imóveis tem uma atração que entra em ação na compra e em cada uma das duas melhorias. A ficha mostra o efeito da próxima estrela. A regra vale também para ações automáticas e melhorias da colheita. Reparar, hipotecar ou quitar não ativa a atração.

- **Teatro Amazonas** reúne os jogadores pelo caminho mais curto, inclusive na contramão. O limite é de 5, 6 ou 7 casas conforme as estrelas. Quem chega ao teatro para na entrada. O concerto e o bondinho dos Arcos da Lapa só mudam posições. O trajeto não cobra aluguéis nem tarifas, não rende bônus ou carimbos e não dispara novas viagens.
- **Cristo Redentor** paga pelas fotos e reduz à metade a próxima rolagem de quem comprou ou melhorou o imóvel. Com 7 nos dados, o personagem anda 4 casas. Passos extras ficam guardados até a lentidão acabar. O café do Museu do Café tira a lentidão. Nas partidas salvas, o Cristo ocupa o terreno do Pão de Açúcar e mantém o par, o valor, o dono e as estrelas. O passeio de balão ainda passa pelo Pão de Açúcar.
- **Ponte JK** dá passes para o atalho, **Farol da Barra** cobre parte do próximo aluguel e **Forte do Presépio** evita danos e o custo do reparo. Consulte os efeitos pendentes em **Meus imóveis** e os resultados em **Jogadas**.

## Administrar os imóveis

O piso ganha a cor e o número de quem comprou o imóvel. A placa de **Aluga-se** mostra o nome, as estrelas e o aluguel em vigor. Ela também indica dano, interdição ou hipoteca. Toque na placa para abrir a ficha. No **Raio-X**, os filtros **Donos** e **Meus imóveis** mostram as estrelas de cada terreno.

Todo imóvel começa com uma estrela. O aluguel básico equivale a 25% do preço. Duas estrelas dobram o aluguel básico e três o triplicam. O jogo aplica os efeitos do par, do festival e dos danos antes de arredondar o valor. A ação **Melhorar** mostra o aluguel previsto. Partidas anteriores mantêm as melhorias já feitas.

- **IPTU** custa 6% do preço com melhorias e vence no início do seu turno nas rodadas 3, 5, 7 e assim por diante, inclusive para imóveis danificados ou hipotecados.
- **Visita** ao próprio imóvel permite uma operação, além daquela disponível antes de lançar os dados. Também é possível manter tudo como está. Cada uma das duas melhorias custa metade do preço original.
- **Hipoteca** libera metade do valor do imóvel, incluindo melhorias e descontando danos. O aluguel fica suspenso até a quitação com 10% de juros. O saldo a quitar reduz o patrimônio. Se a falta de dinheiro para impostos ou eventos exigir a venda de um imóvel hipotecado, o banco retoma a propriedade sem liberar novo crédito.
- **Aluguel em aberto** causa alagamento, vendaval ou deslizamento. O seguro paga o aluguel ao proprietário. O visitante assume uma dívida de 120% do aluguel mais o custo de um reparo. As dívidas reduzem o patrimônio e saem do bônus de R$ 300 por volta. O primeiro dano reduz o aluguel pela metade. O segundo interdita o imóvel. Cada reparo custa 15% do preço original e remove um dano.
- **Prazo vencido** usa dois dados se a pessoa ainda não rolou e segue a direção salva em cada bifurcação. O jogo paga aluguel se o saldo permitir. Se faltar dinheiro, aplica a inadimplência. Compras e reformas automáticas respeitam a reserva. O jogo não faz hipotecas sozinho.

## Desenvolvimento

Use Node.js 24 ou superior, npm e Chrome. Instale as dependências e suba o Pages com o D1 local.

```sh
npm ci
npm run db:local
npm run build
npm run local
```

Abra [a versão local](http://127.0.0.1:8788). Para recarregamento automático do frontend, mantenha o Pages aberto e execute `npm run dev -- --host 127.0.0.1` em outro terminal. A API funciona sem chave local de e-mail para partidas, contas e convites internos.

- `npm test` verifica as regras, os prazos com relógio simulado, o espaço de circulação, as setas nas bifurcações e os filtros do Raio-X.
- `npm run test:api` usa o Pages local para testar sete contas, a disputa entre ações simultâneas e o histórico.
- `npm run test:ui` usa dois contextos isolados do Chrome contra o Pages local. Os testes de integração criam dados fictícios no D1 local.
- `npm run test:scene` exercita compra, melhorias, toque na placa, Raio-X e trilhas no treino local. O teste mede o sinal de áudio no navegador.
- `npm run test:viewport` verifica gestos nas bordas dos painéis e o mapa em quatro tamanhos de tela. Instale o WebKit do Playwright com `npx playwright install webkit`. A emulação não reproduz todos os gestos do sistema operacional.

## Simulação de estratégias

Execute `npm run simulate` para comparar 10 combinações de estratégias em partidas de 8, 12 e 20 rodadas, com 2 a 6 pessoas. O padrão de 200 repetições por cenário totaliza 6.000 partidas. Para escolher outro número, use `npm run simulate -- 500`. O script usa dados locais, alterna a ordem inicial, controla o sorteio por pessoa e rodada e verifica os saldos, prazos e a conclusão das partidas.

Nas 15.000 partidas simuladas da V7, 1.500 duelos compararam duas estratégias que sempre escolhem a mesma direção, com dois dados e a mesma regra de compra. Com a tarifa de R$ 43, a direita venceu 47% dos duelos de 8 rodadas, 51% dos de 12 e 56,8% dos de 20. Foram 774 vitórias em 1.500 duelos (51,6%). Os percentuais medem essas estratégias fixas e podem variar quando as pessoas escolhem a cada bifurcação.

## Publicação nesta máquina

O projeto usa o Cloudflare Pages, o D1 `bancodosimoveis-db` e o Worker agendado `bancodosimoveis-turnos`. O Worker procura turnos vencidos a cada cinco minutos. A API também resolve atrasos antes de aceitar ações e mantém o prazo original para escolher o caminho e decidir a compra. A gravação verifica a versão da sala para impedir que uma jogada seja aplicada duas vezes.

O Git local usa `.githooks`. O gancho `post-commit` compila a versão registrada, aplica migrações, publica o Worker e envia o site ao Pages. Quando há alterações locais fora do commit, a rotina usa uma extração temporária do Git. O gancho `pre-push` tenta publicar o commit atual se ele ainda não tiver sido enviado. O registro da última publicação fica em `.git/bdi-published`. O fluxo funciona sem repositório remoto.

Para publicar uma instalação independente, crie o projeto Pages e o banco D1 em sua própria conta. Ajuste o nome, o ID do banco e o Worker nos dois arquivos de configuração do Wrangler. Atualize também o nome do projeto em `scripts/publish.mjs`, o domínio em `shared/api.ts` e o remetente em `server/mail.ts`. Faça login no Wrangler com acesso a Pages, D1 e scripts de Workers. Execute `npm run hooks` para ativar a rotina neste repositório. Se uma publicação falhar, consulte a saída do Wrangler e use `npm run deploy` para reenviar o commit atual. O comando publica no ambiente de produção.

O Pages lê `RESEND_API_KEY` dos segredos de produção. Para trocar a chave, use `npx wrangler pages secret put RESEND_API_KEY --project-name bancodosimoveis`. O remetente é `jogo@rodrigonahum.com.br`. O site usa links de confirmação e recuperação de uso único, válidos por 30 minutos. O código fixa o domínio de produção em `shared/api.ts` para os links enviados por e-mail.

## Licença

O projeto é distribuído sob a [licença MIT](LICENSE).

As fontes Nunito e Lilita One e os ícones Lucide são servidos pelo próprio site. As licenças das dependências da interface acompanham a publicação em [licencas.txt](public/licencas.txt).
