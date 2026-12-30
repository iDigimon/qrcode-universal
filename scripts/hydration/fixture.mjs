// Use identical props on the server and in a fresh browser realm.
export const initial = 'https://example.org/a'
export const external = 'https://example.org/external'
export const updated = 'https://example.org/b'
export const sizeFor = value => value === initial ? 185 : 222

export function codes(value, element) {
  function props(idPrefix, type) {
    return {
      value, size: sizeFor(value), ecl: 'H', idPrefix,
      gradient: { type, startColor: '#012345', endColor: '#461235' },
      logo: {
        width: 3, borderRadius: 1,
        src: { width: 1, height: 1, data: Uint8Array.of(35, 104, 219, 255) },
      },
    }
  }
  if (value === external) {
    return ['/ok.svg', '/missing.svg'].map(src => element('QRCodeSVG', {
      ...props(src, 'linear'),
      logo: { src, width: 3, borderRadius: 1, crossOrigin: 'anonymous' },
    }, error => window.reports.push([src, error.code])))
  }
  return [
    element('QRCodeSVG', props('inline-a', 'linear')),
    element('QRCodeSVG', props('inline-b', 'radial')),
    element('QRCodeCanvas', { ...props('preview', 'linear'), ssr: 'svg' }),
    element('QRCodeCanvas', { value, size: sizeFor(value), ssr: 'placeholder' }),
  ]
}
