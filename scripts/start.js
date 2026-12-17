import { execFileSync } from 'node:child_process'
import { listener, reportOccupied } from './instance.js'

const port = Number(process.env.PORT || 3000)
const lan = process.argv.includes('--lan')
const current = listener(port)
if (current) {
  reportOccupied(port, lan, current)
} else {
  for (const task of ['model', 'build']) {
    execFileSync(process.execPath, [process.env.npm_execpath, 'run', task], { stdio: 'inherit' })
  }
  const { serve } = await import('../server/index.js')
  serve(port, lan)
}
