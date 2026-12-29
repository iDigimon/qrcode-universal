// Resolve public package paths to the local build while developing this repo.
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { documentation } from './docs.js'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
export default {
  // The same build can be hosted at the domain root or under a Pages project path.
  base: './',
  plugins: [documentation()],
  resolve: {
    alias: Object.entries(pkg.exports).map(([key, paths]) => ({
      find: new RegExp('^' + pkg.name + key.slice(1) + '$'),
      replacement: fileURLToPath(new URL('../' + paths.import.default, import.meta.url)),
    })),
  },
}
