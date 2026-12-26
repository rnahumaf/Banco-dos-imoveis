import { automaticSteps, circuitLaps, lapBonus } from '../../shared/circuit'

export function CircuitGuide({ close }: { close: () => void }) {
  return (
    <div className="stack">
      <h3>Junte mais moedas que seus amigos</h3>
      <p>Toque em uma das cinco casas amarelas. Veja quanto pode ganhar ou perder. Pode trocar de ideia até confirmar.</p>
      <p>Só vale a casa onde você parar. Se aparecerem dois valores, os dois têm a mesma chance.</p>
      <p>Cada volta dá mais {lapBonus} moedas. Assim que alguém completar {circuitLaps} voltas, vence quem tiver mais moedas.</p>
      <p>Se as moedas empatarem, ganha quem andou mais. Se os dois andaram o mesmo tanto, é empate.</p>
      <p>Nas salas online, o jogo avança {automaticSteps} casas por você se o prazo acabar.</p>
      <button className="green" onClick={close}>Entendi</button>
    </div>
  )
}
