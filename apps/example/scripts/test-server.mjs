// Server for the network tests: `node scripts/test-server.mjs`, then for Android `adb reverse tcp:8099 tcp:8099`.
// It listens on every interface, so a physical iPhone reaches it at http://<Mac LAN IP>:8099.
// /rw/* serves the cookie cases of src/real-world/cookies.harness.ts.
import { Buffer } from 'node:buffer';
import { createServer } from 'node:http';

const MANY = 50;

/** Cookie cases for /rw/set: one per attribute the stores must handle. */
const realWorldCookies = () => [
  'plain=1; Path=/',
  'secure=2; Path=/; Secure',
  'httponly=3; Path=/; HttpOnly',
  'pathed=4; Path=/rw/deep',
  'aged=5; Path=/; Max-Age=3600',
  'expired=6; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  'zero=7; Path=/; Max-Age=0',
  'lax=8; Path=/; SameSite=Lax',
  'strict=9; Path=/; SameSite=Strict',
  'none=10; Path=/; SameSite=None',
  'encoded=a%20b%3Bc%E2%82%AC; Path=/',
  ...Array.from({ length: MANY }, (_, i) => `many${String(i).padStart(2, '0')}=${i}; Path=/`),
];

createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://server');
  if (url.pathname.endsWith('/echo')) {
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ host: request.headers.host ?? null, cookie: request.headers.cookie ?? null }));
    return;
  }
  if (url.pathname === '/rw/set') response.setHeader('Set-Cookie', realWorldCookies());
  if (url.pathname === '/rw/domain') {
    // Requested as a.<base>: one cookie for every host under <base>, one for this host only.
    const host = (request.headers.host ?? '').replace(/:\d+$/, '');
    const base = host.slice(host.indexOf('.') + 1);
    response.setHeader('Set-Cookie', [`dom=1; Domain=${base}; Path=/`, 'hostonly=2; Path=/']);
  }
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
  // No host: Node binds :: with IPv4 mapped, so every IPv4 and IPv6 interface is served.
}).listen(8099, () => console.log('http://localhost:8099 (all interfaces)'));
