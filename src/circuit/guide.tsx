import { automaticSteps, circuitLaps, lapBonus } from '../../shared/circuit'

export function CircuitGuide({ close, city, dice }: { close: () => void; city: boolean; dice: boolean }) {
  return (
    <div className="stack">
      <h3>Junte mais moedas que seus amigos</h3>
      {dice ? <>
        <p>Jogue o dado. Seu peão anda o número que sair, de 1 a 6. Veja a casa e escolha se quer usar uma ação antes de confirmar.</p>
        <p>O Remo move um peão 2 casas para frente ou para trás. No seu peão, ele muda a casa da parada. Os outros peões só mudam de lugar. Ninguém perde uma volta já completa.</p>
        <p>Leia a história com calma e toque em Continuar. No treino, os colegas esperam você.</p>
      </> : <p>Toque em uma das cinco casas amarelas. Veja quanto pode ganhar ou perder. Pode trocar de ideia até confirmar.</p>}
      <p>Só vale a casa onde você parar. Se aparecerem dois valores, os dois têm a mesma chance.</p>
      {city && <>
        <p>Quando todos jogam, o relógio avança 6 horas. De noite, procure as lendas. Cada carona só move o peão.</p>
        <p>O sinal de mais junto a uma ação indica que você pode guardá-la. Cabem duas ações diferentes. Toque em uma para usá-la e de novo para desistir. Só vale quando confirmar o destino.</p>
        <p>O Escudo protege você. A Lancha anda mais 2 casas. O Trânsito tira até 2 moedas do próximo prêmio de alguém. No Aeroporto e na Arena, pode mandar trânsito sem gastar uma ação.</p>
      </>}
      <p>Cada volta dá mais {lapBonus} moedas. Assim que alguém completar {circuitLaps} voltas, vence quem tiver mais moedas.</p>
      <p>Se as moedas empatarem, ganha quem andou mais. Se os dois andaram o mesmo tanto, é empate.</p>
      <p>Nas salas online, se o prazo acabar, {dice ? 'o jogo usa o resultado do dado e guarda suas ações.' : 'o jogo avança ' + automaticSteps + ' casas por você.'}</p>
      <button className="green" onClick={close}>Entendi</button>
    </div>
  )
}
