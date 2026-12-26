// Partituras originais. Cada compasso tem 16 semicolcheias. A primeira nota do acorde é o baixo.
// A melodia usa pares de posição e nota MIDI, com pausas entre as frases.
export type Voice =
  'flute' | 'reed' | 'strings' | 'keys' | 'bass' | 'guitar' | 'drum' | 'rim' | 'shaker' | 'bell'
type Theme = {
  title: string
  rhythm: string
  bpm: number
  ambience: [waves: number, leaves: number]
  lead: Voice
  chords: number[][]
  melody: number[][]
  strum: number[]
  beat: number[]
  offbeat: number[]
}
export const themes: Theme[] = [
  {
    title: 'Maré de Belém',
    rhythm: 'Carimbó',
    bpm: 100,
    ambience: [0.1, 0],
    lead: 'flute',
    chords: [
      [38, 54, 57, 59, 64],
      [42, 52, 57, 61],
      [43, 54, 59, 62],
      [45, 55, 59, 61],
      [47, 54, 57, 62],
      [42, 52, 57, 61],
      [40, 55, 59, 62],
      [45, 55, 59, 61],
    ],
    melody: [
      [2, 69, 5, 71, 6, 74, 10, 76, 12, 74],
      [0, 73, 3, 69, 6, 66, 12, 69],
      [0, 71, 3, 74, 6, 78, 10, 76, 14, 74],
      [0, 73, 4, 71, 6, 69],
      [2, 66, 4, 69, 6, 71, 11, 74, 14, 78],
      [0, 76, 3, 73, 6, 69, 10, 66],
      [0, 67, 3, 71, 6, 74, 10, 71, 12, 67],
      [0, 69, 3, 71, 6, 73, 12, 69],
    ],
    strum: [2, 6, 10, 13],
    beat: [0, 6, 8, 14],
    offbeat: [3, 11, 13],
  },
  {
    title: 'Renda de sol',
    rhythm: 'Baião',
    bpm: 112,
    ambience: [0.08, 0.04],
    lead: 'reed',
    chords: [
      [43, 53, 59, 62],
      [48, 55, 60, 64],
      [43, 53, 59, 62],
      [38, 54, 57, 60],
      [43, 53, 59, 62],
      [48, 55, 60, 64],
      [38, 54, 57, 60],
      [43, 55, 59, 62],
    ],
    melody: [
      [0, 71, 3, 74, 6, 77, 8, 74, 11, 71, 14, 69],
      [0, 67, 3, 69, 6, 72, 10, 76, 14, 72],
      [0, 71, 3, 74, 6, 71, 8, 67, 12, 65],
      [0, 66, 3, 69, 6, 72, 8, 74],
      [0, 77, 2, 76, 4, 74, 6, 71, 11, 74, 14, 77],
      [0, 76, 4, 72, 7, 67, 10, 64, 14, 67],
      [0, 69, 3, 72, 6, 74, 8, 72, 10, 69, 12, 66],
      [0, 67, 3, 71, 6, 67, 14, 69],
    ],
    strum: [0, 3, 6, 8, 11, 14],
    beat: [0, 3, 8, 11],
    offbeat: [6, 14],
  },
  {
    title: 'Passeio entre arcos',
    rhythm: 'Choro',
    bpm: 118,
    ambience: [0.038, 0.055],
    lead: 'strings',
    chords: [
      [48, 55, 59, 64],
      [45, 55, 58, 61],
      [38, 53, 57, 60],
      [43, 53, 59, 62],
      [40, 55, 59, 62],
      [45, 55, 58, 61],
      [38, 53, 57, 60],
      [43, 53, 59, 62],
    ],
    melody: [
      [0, 76, 2, 74, 3, 72, 6, 67, 8, 64, 10, 67, 12, 71, 14, 72],
      [0, 73, 4, 76, 6, 79, 9, 76, 12, 73, 14, 69],
      [0, 65, 2, 69, 4, 72, 6, 76, 8, 77, 11, 76, 14, 74],
      [0, 71, 2, 69, 3, 67, 6, 65, 8, 62, 12, 67],
      [0, 64, 3, 67, 6, 71, 8, 74, 11, 76, 14, 79],
      [0, 82, 3, 81, 6, 79, 8, 76, 11, 73, 14, 69],
      [0, 74, 3, 77, 6, 76, 8, 74, 10, 72, 12, 69, 14, 65],
      [0, 67, 2, 71, 4, 74, 6, 77, 8, 76, 10, 74, 12, 71, 14, 67],
    ],
    strum: [0, 3, 6, 10, 12, 15],
    beat: [0, 8],
    offbeat: [4, 7, 12, 15],
  },
  {
    title: 'Varanda ao entardecer',
    rhythm: 'Bossa nova',
    bpm: 84,
    ambience: [0, 0.085],
    lead: 'keys',
    chords: [
      [41, 52, 57, 60, 67],
      [41, 51, 57, 62],
      [46, 53, 57, 62],
      [39, 55, 58, 61],
      [45, 52, 55, 60],
      [38, 54, 60, 64],
      [43, 53, 58, 62],
      [48, 52, 58, 62],
    ],
    melody: [
      [3, 69, 6, 72, 10, 76, 14, 74],
      [2, 72, 5, 69, 8, 67],
      [0, 65, 3, 69, 6, 72, 10, 74],
      [0, 73, 4, 70, 7, 67, 12, 65],
      [3, 64, 6, 67, 8, 71, 12, 72],
      [2, 69, 5, 66, 8, 64],
      [0, 65, 6, 69, 10, 70, 14, 74],
      [0, 72, 3, 67, 6, 64, 12, 62],
    ],
    strum: [0, 3, 6, 10, 13],
    beat: [0, 7, 8, 15],
    offbeat: [3, 6, 10, 13],
  },
]

export type Note = { voice: Voice; at: number; midi: number; length: number; volume: number }
export function bar(theme: Theme, index: number) {
  const unit = 15 / theme.bpm,
    n = index % 8,
    answer = index % 16 >= 8
  const [root, ...chord] = theme.chords[n]
  const phrase = theme.melody[n]
  const notes: Note[] = []
  function hit(voice: Voice, step: number, midi: number, duration: number, volume: number) {
    const swing = step % 2 === 1 ? 0.07 : 0
    notes.push({ voice, at: (step + swing) * unit, midi, length: duration * unit, volume })
  }
  hit('bass', 0, root, 5, 0.16)
  hit('bass', 8, root > 43 ? root - 5 : root + 7, 4, 0.14)
  if (n % 2) hit('bass', 14, theme.chords[(n + 1) % 8][0] - 1, 1.9, 0.087)
  for (const step of theme.strum) {
    chord.forEach((pitch, j) =>
      hit('guitar', step + j * 0.062, pitch, step === 0 ? 4.5 : 2.1, 0.056 - j * 0.004),
    )
  }
  for (const step of theme.beat) hit('drum', step, step % 4 ? 44 : 38, 1.55, step % 4 ? 0.066 : 0.14)
  for (const step of theme.offbeat) hit('rim', step, 74, 0.6, theme.lead === 'keys' ? 0.024 : 0.049)
  for (let j = 0; j < 16; j += theme.lead === 'reed' ? 2 : 1) {
    hit(
      theme.lead === 'reed' ? 'bell' : 'shaker',
      j,
      99,
      j % 4 === 2 ? 1.15 : 0.53,
      j % 4 === 2 ? 0.035 : 0.017,
    )
  }
  // Na resposta, o violão alterna com a melodia e dá espaço à percussão.
  if (answer && (n === 1 || n === 3 || n === 7)) {
    for (let j = 0; j < 5; j++) {
      hit('guitar', j * 2 + 2, chord[(j + 1) % chord.length] + 12, 3.8, 0.115)
    }
  } else {
    for (let j = 0; j < phrase.length; j += 2) {
      const length = Math.min(6, (phrase[j + 2] ?? 16) - phrase[j])
      hit(theme.lead, phrase[j], phrase[j + 1], length * 0.89, theme.lead === 'reed' ? 0.08 : 0.105)
      if (answer && length >= 3) hit('guitar', phrase[j] + 0.08, phrase[j + 1] - 12, length, 0.062)
    }
  }
  return { notes, seconds: unit * 16 }
}
