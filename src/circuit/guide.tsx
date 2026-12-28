import { automaticSteps, circuitLaps, lapBonus, startingCoins } from '../../shared/circuit'
import { cardKeys, cards } from '../../shared/specials'
import { powers, type Power } from '../../shared/circuit-events'
import { cardEffect, refill } from './explain'

export function CircuitGuide({ close, city, dice, extended, specials }: { specials: boolean; close: () => void; city: boolean; dice: boolean; extended: boolean }) {
  if (specials) return <div className="stack">
    <h3>Como ganhar</h3>
    <p>Cada jogador começa com {startingCoins} moedas e uma carta especial aleatória. A partida termina assim que alguém completa {circuitLaps} voltas.
      Vence quem tiver mais moedas. Saldos iguais dão empate.</p>
    <h3>Seu turno</h3>
    <p>Jogue o dado comum e use até uma carta especial, em qualquer ordem. Você pode usar uma carta que acabou de receber.</p>
    <p>Chacoalhe o dado e solte para arremessar. A força e a direção do gesto mudam o lançamento.
      No celular, toque em Chacoalhar e sacuda o aparelho. No teclado, alterne ← e → quatro vezes.</p>
    <p>Depois do dado comum, escolha onde parar. Por 1 moeda, você pode andar uma casa a mais ou a menos.</p>
    <p>Uma carta com dado só sai da mão no arremesso. Para usá-la mais tarde, toque em Guardar.</p>
    <p>Só a casa do dado comum tem efeito. Em uma casa de risco, descarte uma carta para ignorar o efeito. Você mantém a ação especial.</p>
    <p>As setas mostram os movimentos extras da história e somem ao tocar em Continuar. A carona não ativa a segunda casa.</p>
    <p>Uma linha pontilhada liga duas casas enquanto uma afeta a outra. Toque em uma delas para ver o motivo e o prazo.</p>
    <p>Na Vazante, o guia recebe 3 moedas pelo passeio no Igarapé. O prato do dia no Restaurante flutuante cai de 2 para 1 moeda até o guia voltar a jogar.</p>
    <p>Nas casas roxas, lance o dado especial. O dado verde vale moedas. O de tijolos vale casas.</p>
    <p>Cada volta dá {lapBonus} moedas e uma carta aleatória. Se voltar à anterior, perde até {lapBonus} moedas e mantém a carta.</p>
    <h3>Cartas especiais</h3>
    <p>Você poderá receber outras durante o jogo. Guarde quantas quiser. Só aparecem as que você pode usar.</p>
    {cardKeys.map(key => <p key={key}><b>{cards[key].name}</b> · {cards[key].text}
      {key === 'paddle' && ' Você lança o dado.'}
      {key === 'jam' && ' Só de dia. Ainda é possível usar uma carta.'}
      {key === 'steal' && ' Só à noite.'}
      {key === 'discard' && ' Todos veem as cartas descartadas.'}</p>)}
    <p>O relógio avança 6 horas por rodada. Se o prazo acabar, o jogo conclui a jogada por você.</p>
    <button className="green" onClick={close}>Entendi</button>
  </div>
  const legacyCards: Power[] = dice ? ['paddle', 'jam', 'shield', 'boat'] : ['jam', 'shield', 'boat']
  return (
    <div className="stack">
      <h3>Como ganhar</h3>
      <p>Você começa com {startingCoins} moedas. Cada volta dá mais {lapBonus}. Quando alguém completa {circuitLaps} voltas,
        a partida acaba. Vence quem tiver mais moedas.</p>
      <p>Se o saldo empatar, vence quem andou mais. Se a distância também for igual, é empate.</p>
      <h3>Na sua vez</h3>
      {dice ? <>
        <p>Toque em qualquer casa, mesmo na vez de outra pessoa. Você vê o prêmio, o custo e o que a carta faz, sem gastar sua vez.</p>
        <p>Jogue o dado uma vez. Se sair 3, você anda 3 casas. Antes de confirmar, pode usar uma carta além de andar.
          Toque na mesma carta de novo para desistir.</p>
      </> : <p>Toque em uma das cinco casas amarelas. Confira os prêmios e os custos. Você pode mudar de ideia até confirmar.</p>}
      <p>Só a casa onde você para dá o prêmio ou cobra o custo. Se aparecerem duas ou três opções, todas têm a mesma chance.
        Uma carona pode render o bônus de volta, mas não ativa outra casa.</p>
      {city && <>
        <h3>Quando gastar uma carta</h3>
        <p>Você pode guardar duas cartas diferentes. Além de andar, você pode usar uma só ação extra por turno.
          Usar uma carta não custa moedas. Quando você confirma, ela sai da sua mão e não volta sozinha.</p>
        {legacyCards.map(key => <div key={key}>
          <h3>{powers[key].name}</h3>
          <p>{cardEffect(key, dice)} {key === 'paddle' && 'Se mover outro peão, ele não ativa a casa, mas pode completar uma volta e ganhar ' + lapBonus + ' moedas. '}
            {key === 'jam' && 'O Trânsito não aumenta custos nem reduz o bônus de volta. No Aeroporto e na Arena, você pode enviá-lo sem gastar carta. Isso conta como sua ação extra. '}
            {refill(key, extended)} {key === 'paddle' && 'Se chegar usando o Remo, não recebe outro nessa mesma jogada.'}</p>
        </div>)}
        <h3>Dia e noite</h3>
        <p>Depois que todos jogam, o relógio avança 6 horas. Os prêmios podem mudar. Durante a Cidade submersa,
          por exemplo, o Porto paga 2 moedas até amanhecer.</p>
        <p>Toque em Continuar quando terminar de ler. No treino, os colegas esperam. Na sala online, os outros jogadores podem seguir.</p>
      </>}
      <p>Se o prazo online acabar, {dice ? 'o jogo usa o número que saiu ou lança o dado por você. Suas cartas ficam guardadas.' :
        'o jogo avança ' + automaticSteps + ' casas por você.'}</p>
      <button className="green" onClick={close}>Entendi</button>
    </div>
  )
}
