import { automaticSteps, circuitLaps, lapBonus } from '../../shared/circuit'

export function CircuitGuide({ close, city }: { close: () => void; city: boolean }) {
  return (
    <div className="stack">
      <h3>Junte mais moedas que seus amigos</h3>
      <p>Toque em uma das cinco casas amarelas. Veja quanto pode ganhar ou perder. Pode trocar de ideia até confirmar.</p>
      <p>Só vale a casa onde você parar. Se aparecerem dois valores, os dois têm a mesma chance.</p>
      {city && <>
        <p>Quando todos jogam, o relógio avança 6 horas. De noite, procure as lendas. Cada carona só move o peão.</p>
        <p>O sinal de mais junto a uma ação indica que você pode guardá-la. Cabem duas ações diferentes. Toque em uma para usá-la e de novo para desistir. Só vale quando confirmar o destino.</p>
        <p>O Escudo protege você. A Lancha anda mais 2 casas. O Trânsito tira até 2 moedas do próximo prêmio de alguém. No Aeroporto e na Arena, pode mandar trânsito sem gastar uma ação.</p>
      </>}
      <p>Cada volta dá mais {lapBonus} moedas. Assim que alguém completar {circuitLaps} voltas, vence quem tiver mais moedas.</p>
      <p>Se as moedas empatarem, ganha quem andou mais. Se os dois andaram o mesmo tanto, é empate.</p>
      <p>Nas salas online, o jogo avança {automaticSteps} casas por você se o prazo acabar.</p>
      <button className="green" onClick={close}>Entendi</button>
    </div>
  )
}
