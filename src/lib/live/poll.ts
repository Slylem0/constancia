export function shouldPoll(hidden: boolean, total: number) {
  return !hidden && total === 0
}

export function waitDelay(elapsed: number) {
  return elapsed < 15000 ? 1500 : elapsed < 60000 ? 3000 : 6000
}

export function retryDelay(failures: number) {
  return Math.min(16000, 1000 * 2 ** failures)
}

export function waiting(room: {
  worker: boolean; joined: boolean; original: number | null; amount: number | null; total: number
}) {
  if (room.total) return false
  if (!room.joined) return true
  const workerDecides = !room.amount || room.amount !== room.original
  return room.worker !== workerDecides
}
