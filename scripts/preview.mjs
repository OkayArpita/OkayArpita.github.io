import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { parseArgs } from 'node:util';
import sirv from 'sirv';

const {
  values: { host, port },
} = parseArgs({
  options: {
    host: { type: 'string', default: '127.0.0.1' },
    port: { type: 'string', default: '4321' },
  },
});

// A cached, case-sensitive directory listing loses the legacy /Projects URLs
// on NTFS, where both /projects and /Projects occupy the same directory.
// Resolve requests against the filesystem as the dev media middleware does.
const missing = readFileSync('dist/404.html');
const serve = sirv('dist', {
  dev: true,
  onNoMatch(_req, res) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(missing);
  },
});
createServer(serve).listen(Number(port), host, () => {
  console.log('Preview at http://' + host + ':' + port + '/');
});
