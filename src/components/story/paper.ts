import type { Key } from './choreography'

// The focal scene (spec 011 AC-24): Doña Luz corrects December's payment and the rule plays out. Every
// track is keyed on the scene's beat, 0 (confirmed at the old amount) to 1 (confirmed at the new one),
// so scrolling back runs it back. The order is the product's own rule:
//   strike the old amount, take back the copy and Marisol's confirmation and count 0, write the new
//   amount, wait, Marisol confirms, the copy returns, count the new amount once.
export const correction = {
  amount: [[0, 1]],
  strike: [[0.08, 0], [0.18, 1]],
  marisol: [[0.18, 1], [0.22, 0], [0.62, 0], [0.66, 1]],
  luz: [[0, 1]],
  copy: [[0.18, 1], [0.26, 0], [0.68, 0], [0.78, 1]],
  confirmed: [[0.18, 1], [0.21, 0], [0.66, 0], [0.69, 1]],
  next: [[0.22, 0], [0.34, 1]],
  edge: [[0.24, 0], [0.32, 1], [0.64, 1], [0.68, 0]],
  declared: [[0.21, 0], [0.25, 1], [0.63, 1], [0.66, 0]],
  // What December counts: 0 is the old amount, 1 is nothing, 2 is the new amount.
  count: [[0.18, 0], [0.26, 1], [0.7, 1], [0.78, 2]],
} satisfies Record<string, Key[]>
