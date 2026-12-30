import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'

const report = 'coverage/lcov.info'
mkdirSync('coverage', { recursive: true })
rmSync(report, { force: true })
execFileSync(process.execPath, [
  '--test', '--experimental-test-coverage', '--enable-source-maps',
  // Node applies the filter both before and after resolving source maps.
  '--test-coverage-include=dist/esm/**/*.js',
  '--test-coverage-include=src/**/*.ts',
  '--test-reporter=spec', '--test-reporter-destination=stdout',
  '--test-reporter=lcov', '--test-reporter-destination=' + report,
  'tests/*.test.mjs',
], { stdio: 'inherit' })

// An unmapped report would refer to dist/, which is absent from the Git checkout.
const lcov = readFileSync(report, 'utf8')
const sources = [...lcov.matchAll(/^SF:(.+)$/gm)].map(match => match[1])
assert(sources.length && /^DA:\d+,[1-9]/m.test(lcov), 'No covered lines in ' + report)
for (const file of sources) {
  assert(file.startsWith('src/') && file.endsWith('.ts') && existsSync(file), 'Invalid LCOV source: ' + file)
}
// A new module that no test loads has no SF record at all. The standalone IIFE
// is intentionally exercised only by the browser suite.
const expected = readdirSync('src', { recursive: true })
  .filter(file => file.endsWith('.ts') && file !== 'iife.ts')
  .map(file => 'src/' + file.replaceAll('\\', '/'))
const missing = expected.filter(file => !sources.includes(file))
assert.deepEqual(missing, [], 'Missing TypeScript sources in ' + report + ' — ' + missing.join(', '))
console.log('Verified', sources.length, 'TypeScript sources in', report)
