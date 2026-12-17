import { spawnSync } from 'node:child_process'
import { networkInterfaces } from 'node:os'

function output(cmd, ...args) {
  return spawnSync(cmd, args, { encoding: 'utf8' }).stdout?.trim() || ''
}

// Partager la même identification entre le lancement et l’arrêt. Un autre jeu
// ou une autre copie du projet ne doit pas être pris pour cette instance.
export function listener(port) {
  const pid = output('lsof', '-nP', '-a', '-i4TCP:' + port, '-sTCP:LISTEN', '-t')
  if (!pid) return null
  if (/^\d+$/.test(pid) &&
      output('lsof', '-a', '-p', pid, '-d', 'cwd', '-Fn').split('\n').includes('n' + process.cwd())) {
    const cmd = output('ps', '-p', pid, '-o', 'command=')
    if (/^(?:\S+\/)?node (?:server\/index|scripts\/start)\.js( --lan)?$/.test(cmd)) {
      return { pid: Number(pid), lan: cmd.endsWith(' --lan') }
    }
  }
  return { other: true }
}

export function printLinks(port, lan) {
  console.log('PédéTix • http://127.0.0.1:' + port)
  if (lan) {
    for (const net of Object.values(networkInterfaces()).flat()) {
      if (!net.internal && net.family === 'IPv4') console.log('Réseau local • http://' + net.address + ':' + port)
    }
  }
}

export function reportOccupied(port, lan, current) {
  if (!current?.pid) {
    console.error('Port ' + port + ' déjà occupé par un autre service. Aucun processus arrêté.')
    process.exitCode = 1
    return
  }
  console.log('PédéTix est déjà lancé ' + (current.lan ? 'en mode réseau.' : 'sur ce Mac uniquement.'))
  printLinks(port, current.lan)
  if (lan !== current.lan) {
    console.log('Pour changer de mode, utilise « npm stop && ' + (lan ? 'npm run lan' : 'npm start') + ' ».')
  }
}
