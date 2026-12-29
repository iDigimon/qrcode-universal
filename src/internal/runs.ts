import type { QRMatrix } from '../types.js'

/** Scan a row at a time without materializing an array of module objects. */
export function forEachDarkRun(qr: QRMatrix, emit: (x: number, y: number, length: number) => void): void {
  for (let y = 0; y < qr.size; y++) {
    let start = -1
    for (let x = 0; x < qr.size; x++) {
      if (qr.get(x, y)) {
        if (start === -1) start = x
      } else if (start !== -1) {
        emit(start, y, x - start)
        start = -1
      }
    }
    if (start !== -1) emit(start, y, qr.size - start)
  }
}
