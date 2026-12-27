// O cenário e os peões usam o mesmo centro e a mesma medida de casa.
export type Layout = {
  width: number
  height: number
  top: number
  rows: 7 | 13
  row: number
  column: number
  scale: number
  clearance: number
}

export function verticalLayout(width: number, height: number, top: number, bottom: number, clearance: number): Layout {
  const row = (height - top - bottom) / 13
  const column = Math.min((width - 10) / 7, row * 1.42)
  return { width, height, top, rows: 13, row, column, scale: Math.min(column / 146, row / 132), clearance }
}

export function squareLayout(width: number, height: number, top: number, clearance: number): Layout {
  const space = clearance - top
  const side = Math.max(7, Math.min(width - 12, space))
  const row = side / 7
  return { width, height, top: top + (space - side) / 2, rows: 7, row, column: row, scale: row / 146, clearance }
}

export function position(index: number, layout?: Layout) {
  if (!layout) {
    const col = Math.max(0, Math.min(6, index - 6, 24 - index))
    const row = Math.min(6, Math.max(0, 6 - index, index - 12))
    return { x: 530 + (col - 3) * (143 + row * 0.67), y: 95 + row * 130 }
  }
  const up = layout.rows - 1
  const col = Math.max(0, Math.min(6, index - up, 2 * (up + 6) - index))
  const row = Math.min(up, Math.max(0, up - index, index - up - 6))
  return { x: layout.width / 2 + (col - 3) * layout.column, y: layout.top + (row + .5) * layout.row }
}
