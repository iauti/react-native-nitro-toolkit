// Server for the network tests: `node scripts/test-server.mjs`, then for Android `adb reverse tcp:8099 tcp:8099`.
import { Buffer } from 'node:buffer';
import { createServer } from 'node:http';

createServer((request, response) => {
  if (request.url === '/cookies') {
    response.setHeader('Set-Cookie', [
      'root=1; Path=/',
      'deep=2; Path=/deep/path; HttpOnly',
      'lasting=3; Path=/; Max-Age=3600',
    ]);
  }
  response.statusCode = request.url === '/missing' ? 404 : 200;
  response.setHeader('Content-Type', 'image/png');
  response.end(Buffer.from([0, 1, 2, 253, 254, 255]));
}).listen(8099, () => console.log('http://localhost:8099'));
