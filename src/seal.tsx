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
        A bandeira indica o dono. Cada ponto dourado vale uma melhoria. Cinza indica hipoteca. Uma barreira
        indica dano e duas indicam interdição.
      </p>
    </section>
  )
}
