// Coordenadas lógicas do tabuleiro antigo e das 36 casas no mapa vertical.
export type Layout = {
  width: number
  height: number
  top: number
  row: number
  column: number
  scale: number
  clearance: number
}

export function verticalLayout(width: number, height: number, top: number, bottom: number, clearance: number): Layout {
  const row = (height - top - bottom) / 13
  const column = Math.min((width - 10) / 7, row * 1.42)
  return { width, height, top, row, column, scale: Math.min(column / 146, row / 132), clearance }
}

export function position(index: number, layout?: Layout) {
  if (!layout) {
    const col = Math.max(0, Math.min(6, index - 6, 24 - index))
    const row = Math.min(6, Math.max(0, 6 - index, index - 12))
    return { x: 530 + (col - 3) * (143 + row * 0.67), y: 95 + row * 130 }
  }
  const col = Math.max(0, Math.min(6, index - 12, 36 - index))
  const row = Math.min(12, Math.max(0, 12 - index, index - 18))
  return { x: layout.width / 2 + (col - 3) * layout.column, y: layout.top + (row + .5) * layout.row }
}
