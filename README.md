# Banco dos Imóveis V2

[Jogue no navegador](https://bancodosimoveis.pages.dev). [O treino em 3D](https://bancodosimoveis.pages.dev/treino) funciona sem conta e fica salvo no navegador. As partidas online exigem cadastro com e-mail e senha.

## Jogar com amigos

1. Selecione **Criar sala**. Escolha o prazo de cada turno e o número de rodadas.
2. Copie o link ou use **Convidar**. Para mandar convites por e-mail, confirme seu endereço no perfil. Quem abrir o link pode entrar com uma conta existente ou criar uma.
3. Inicie a partida quando todos entrarem. Cada sala aceita de duas a seis pessoas. Quem criou a sala pode remover um participante e impedir seu retorno.
4. Em **Regras automáticas**, defina o lance máximo, a reserva de caixa, a rota preferida e a compra por prazo vencido. Só você vê seus limites. O botão **Como jogar** explica os aluguéis, os leilões, as dívidas e a pontuação.
5. Abra **Minhas salas** para retomar o jogo. O perfil guarda os resultados, as pessoas com quem você jogou e os amigos que marcou com estrela.

Cada link contém o código de acesso de uma sala privada. Compartilhe-o apenas com os convidados. As partidas não têm valor monetário real.

## Explorar o arquipélago

O mapa tem 36 casas e quatro bifurcações. Depois de lançar os dados, compare os destinos A e B da primeira bifurcação e escolha por onde seguir. Se passar por outra bifurcação na mesma jogada, o personagem segue pela via principal. Você pode fechar o jogo e tomar a decisão mais tarde, dentro do prazo do turno.

Seis casas levam você a outro ponto do mapa de barco, balão ou avião. Ao desembarcar, você pode comprar o imóvel, leiloá-lo ou pagar aluguel. A viagem não dá o bônus de volta. Na Mina de Ouro, você pode encontrar uma pepita ou pagar por reparos. Na Festa da Colheita, você ganha uma melhoria ou recebe R$ 180.

- Arraste o mapa para navegar. Use a roda do mouse, o gesto de pinça ou os botões de zoom para ver de perto.
- Gire a câmera com os botões laterais. No computador, arraste com o botão direito para girar e inclinar a câmera.
- Toque em uma casa para consultar o preço e o aluguel ou ver o efeito de um evento. Selecione um jogador no painel para localizar o personagem.
- Use **Visão geral** para voltar ao mapa inteiro. Com o foco no mapa, use as setas para deslocar a câmera, Q e E para girar, + e − para o zoom e 0 para voltar à visão geral.

A cena 3D usa Three.js e WebGL 2. Em dispositivos sem esse recurso, o jogo oferece um mapa simplificado com as mesmas decisões. Para reduzir as animações, ative a preferência de movimento reduzido do dispositivo.

## Desenvolvimento

Use Node.js 24 ou superior, npm e Chrome. Instale as dependências e suba o Pages com o D1 local.

```sh
npm ci
npm run db:local
npm run build
npm run local
```

Abra [a versão local](http://127.0.0.1:8788). Para recarregamento automático do frontend, mantenha o Pages aberto e execute `npm run dev -- --host 127.0.0.1` em outro terminal. A API funciona sem chave local de e-mail para partidas, contas e convites internos.

- `npm test` verifica o motor de regras e os prazos com relógio simulado.
- `npm run test:api` usa o Pages local para testar sete contas, a disputa entre ações simultâneas e o histórico.
- `npm run test:ui` usa dois contextos isolados do Chrome contra o Pages local. Os testes de integração criam dados fictícios no D1 local.

## Publicação nesta máquina

O projeto usa o Cloudflare Pages, o D1 `bancodosimoveis-db` e o Worker agendado `bancodosimoveis-turnos`. O Worker procura turnos vencidos a cada cinco minutos. A API também resolve atrasos antes de aceitar ações e mantém o prazo original para escolher o caminho e decidir a compra. A gravação verifica a versão da sala para impedir que uma jogada seja aplicada duas vezes.

O Git local usa `.githooks`. O gancho `post-commit` compila a versão registrada, aplica migrações, publica o Worker e envia o site ao Pages. Quando há alterações locais fora do commit, a rotina usa uma extração temporária do Git. O gancho `pre-push` tenta publicar o commit atual se ele ainda não tiver sido enviado. O registro da última publicação fica em `.git/bdi-published`. O fluxo funciona sem repositório remoto.

Em outra máquina, faça login no Wrangler com acesso a Pages, D1 e scripts de Workers. Execute `npm run hooks` para ativar a rotina neste repositório. Se uma publicação falhar, consulte a saída do Wrangler e use `npm run deploy` para reenviar o commit atual. O comando publica no ambiente de produção.

O Pages lê `RESEND_API_KEY` dos segredos de produção. Para trocar a chave, use `npx wrangler pages secret put RESEND_API_KEY --project-name bancodosimoveis`. O remetente é `jogo@rodrigonahum.com.br`. O site usa links de confirmação e recuperação de uso único, válidos por 30 minutos. O código fixa o domínio de produção em `shared/api.ts` para os links enviados por e-mail.

As fontes Nunito e Lilita One e os ícones Lucide são servidos pelo próprio site. As licenças das dependências da interface acompanham a publicação em [licencas.txt](public/licencas.txt).
