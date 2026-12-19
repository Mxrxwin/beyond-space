import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.webp': 'image/webp',
}
const port = Number(process.env.PORT || 4173)
createServer(async (req, res) => {
  let url = new URL(req.url, 'http://localhost').pathname
  if (url === '/') url = '/index.html'
  if (!/^\/(index\.html|(?:assets|src)\/[\w.-]+)$/.test(url) || !types[extname(url)])
    return res.writeHead(404).end()
  try {
    const data = await readFile('.' + url)
    res.writeHead(200, { 'Content-Type': types[extname(url)] })
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port))
