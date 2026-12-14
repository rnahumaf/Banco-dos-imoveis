import { places, seals } from './places'

export function Seal({ index }: { index: number }) {
  const place = places[index]
  return (
    <b className="place-seal" style={{ borderColor: place.tint }} aria-hidden="true">
      {place.symbol}
    </b>
  )
}
export function Key() {
  return (
    <section className="place-key">
      <h3>Como ler o piso</h3>
      <p>
        O verde marca a casa de quem está jogando. O turquesa indica as outras casas liberadas e o cinza
        mostra as que ficaram fora do alcance dos dados.
      </p>
      <p>
        Cor e letra iguais formam um par, de A a L. Com os dois imóveis ativos, o aluguel de cada um sobe 50%.
      </p>
      <div>
        {seals
          .filter((s) => s.pair === undefined)
          .map((s) => (
            <span key={s.symbol}>
              <Seal index={places.findIndex((place) => place.symbol === s.symbol)} />
              {s.name}
            </span>
          ))}
      </div>
      <p>
        A cor da borda e o número na placa identificam o dono. Cada imóvel começa com uma estrela. Duas
        estrelas dobram o aluguel básico e três o triplicam. Toque na placa para ver a ficha do imóvel.
      </p>
    </section>
  )
}
