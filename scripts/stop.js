import { listener } from './instance.js'

const port = Number(process.env.PORT || 3000)
const current = listener(port)
if (current?.pid) {
  process.kill(current.pid, 'SIGTERM')
  console.log('Serveur PédéTix arrêté.')
} else {
  console.log('Aucun serveur de ce projet trouvé sur le port ' + port + '.')
}
