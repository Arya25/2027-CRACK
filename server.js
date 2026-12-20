// Zero-dependency server. Serves ./public and persists state to ./data/prep.json
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA = path.join(__dirname, 'data', 'prep.json');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

http.createServer((req, res) => {
  if (req.url === '/api/data') {
    if (req.method === 'GET') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(fs.existsSync(DATA) ? fs.readFileSync(DATA) : 'null');
    }
    if (req.method === 'PUT') {
      let body = '';
      req.on('data', c => (body += c));
      req.on('end', () => {
        try {
          JSON.parse(body);
          fs.mkdirSync(path.dirname(DATA), { recursive: true });
          fs.writeFileSync(DATA, JSON.stringify(JSON.parse(body), null, 2));
          res.end('ok');
        } catch (e) { res.statusCode = 400; res.end('bad json'); }
      });
      return;
    }
  }
  const rel = req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0];
  const file = path.join(PUBLIC, path.normalize(rel));
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file)) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'text/plain');
  res.end(fs.readFileSync(file));
}).listen(PORT, () => console.log(`Prep tracker running at http://localhost:${PORT}`));
