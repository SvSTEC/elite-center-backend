import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.env.ELITE_DATA_DIR ??= resolve(projectDirectory, 'data')

await import('./api.js')
