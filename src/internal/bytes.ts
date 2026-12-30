// Intrinsic accessors work for views from other realms and Node.js Buffer,
// even if the view defines its own length or Symbol.toStringTag.
const typedArray = Object.getPrototypeOf(Uint8Array.prototype)
const getTag = Object.getOwnPropertyDescriptor(typedArray, Symbol.toStringTag)!.get!
const getLength = Object.getOwnPropertyDescriptor(typedArray, 'length')!.get!

export function byteViewLength(value: Uint8Array | Uint8ClampedArray): number {
  return getLength.call(value)
}

export function byteViewKind(value: unknown) {
  const tag: unknown = getTag.call(value)
  return tag === 'Uint8Array' || tag === 'Uint8ClampedArray' ? tag : undefined
}
