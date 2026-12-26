import { actionBudget, movementBudget } from '../../shared/manaus/economy'

export function ManausGuide({ close }: { close: () => void }) {
  return (
    <div className="stack">
      <h3>O que a cidade reconhece</h3>
      <p>
        Realize um projeto em cada dimensão do Legado. São quatro ao todo, um de Cultura, um de Natureza,
        um de Comunidade e um de Desenvolvimento. Toque em <b>Legado</b> ao lado da localização para
        comparar iniciativas, locais, custos e efeitos desde o primeiro turno.
      </p>
      <p>
        Um ciclo termina depois que todos jogam. A comunidade reconhece os projetos entregues e verifica
        a vitória nesse momento. Quem concluir as quatro dimensões no mesmo ciclo divide a vitória.
        A partida dura até isso acontecer.
      </p>
      <h3>Seu primeiro turno</h3>
      <p>
        Comece no Largo de São Sebastião. Converse com a gravurista e veja como reunir os artistas para
        abrir um café cultural. Também dá para passar na Feira da Eduardo Ribeiro, comprar uma banca
        ou visitar o Teatro. Conferir um lugar, entrar e conversar são ações gratuitas.
      </p>
      <p>
        Você recebe {movementBudget} pontos de deslocamento e {actionBudget} pontos de ação (PA) por turno.
        Comprar ou ampliar custa 2 PA. Trabalhar, vender, fazer uma atividade, enviar ou aceitar uma proposta
        custa 1 PA cada. Pode trabalhar e fazer uma atividade uma vez por turno. Encerrar o turno descarta a sobra.
      </p>
      <h3>Ruas, barcos e projetos</h3>
      <p>
        Toque na construção ou arraste o personagem para conferir a rota. Só a confirmação gasta deslocamento
        e cobra a passagem indicada. Compare as alternativas na ficha. O expresso economiza deslocamento.
        A cheia abre atalhos fluviais. Para entregar um contrato, pare no destino até o ciclo indicado.
      </p>
      <p>
        Um projeto avança uma etapa por ciclo. A etapa de trabalho usa 2 PA e ocupa o trabalho daquele turno.
        Na última etapa, entregue o serviço à comunidade. Você também pode apoiar o projeto de outra pessoa.
        O reconhecimento cabe a quem entrega o projeto.
      </p>
      <p>
        Abra a demanda do imóvel para ver receita, manutenção e impacto no bairro. Consulte o calendário antes de
        investir. População, negócios vizinhos, serviços, clima e eventos mudam a procura e o resultado do ciclo.
      </p>
      <p>
        Arraste o mapa e use dois dedos ou a roda do mouse para ajustar o zoom. Toque em Manaus para ver a cidade.
        A bússola abre as propostas, as regras automáticas, o som e o resumo da última jogada.
      </p>
      <p>
        Mapa adaptado de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>.
        {' '}Consulte as <a href="/geografia.txt" target="_blank" rel="noreferrer">fontes cartográficas</a>,
        a <a href="/manaus.json" download>base geográfica</a> e as
        {' '}<a href="/cultura-manaus.txt" target="_blank" rel="noreferrer">referências culturais</a>.
      </p>
      <button className="green" onClick={close}>Entendi</button>
    </div>
  )
}
