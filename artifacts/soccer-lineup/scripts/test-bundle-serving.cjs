const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const net = require('node:net');
const { once } = require('node:events');
const bundleServer = require('../server/serve.js');

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-control-bundle-test-'));
const staticRoot = path.join(tempRoot, 'static-build');
const webRoot = path.join(tempRoot, 'web-build');
const canary = 'OUTSIDE_BUNDLE_MUST_NEVER_BE_SERVED';
const outsideDir = path.join(tempRoot, 'outside-dir');
const canaryPath = path.join(outsideDir, 'outside-canary.txt');

function writeFixture(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
}

function request(port, requestPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method: 'GET',
        path: requestPath,
        headers,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

function rawRequest(port, requestText) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    const chunks = [];
    socket.on('connect', () => socket.end(requestText));
    socket.on('data', (chunk) => chunks.push(chunk));
    socket.on('error', reject);
    socket.on('end', () => {
      const response = Buffer.concat(chunks).toString('utf8');
      const status = Number(response.match(/^HTTP\/\d(?:\.\d)?\s+(\d+)/)?.[1]);
      resolve({ status, raw: response, body: response.split('\r\n\r\n').slice(1).join('\r\n\r\n') });
    });
  });
}

async function main() {
  writeFixture(path.join(staticRoot, 'assets', 'known.txt'), 'KNOWN_BUNDLE_ASSET');
  writeFixture(path.join(staticRoot, 'android', 'manifest.json'), '{"platform":"android"}');
  writeFixture(path.join(staticRoot, 'ios', 'manifest.json'), '{"platform":"ios"}');
  writeFixture(path.join(webRoot, 'index.html'), '<main>WEB_FALLBACK</main>');
  writeFixture(canaryPath, canary);
  // Windows needs a directory junction unless the account can create symlinks.
  fs.symlinkSync(
    outsideDir,
    path.join(staticRoot, 'assets', 'external'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );

  const server = bundleServer.createServer({
    staticRoot,
    webRoot,
    requestBasePath: '',
    allowedHosts: ['127.0.0.1'],
  });

  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address();

    const asset = await request(port, '/assets/known.txt');
    assert.equal(asset.status, 200, 'a valid native bundle asset should be served');
    assert.equal(asset.body, 'KNOWN_BUNDLE_ASSET');
    assert.equal(asset.headers['x-content-type-options'], 'nosniff');
    assert.match(asset.headers['content-security-policy'], /frame-ancestors 'self'/);
    assert.match(asset.headers['content-security-policy'], /https:\/\/\*\.replit\.dev/);
    assert.equal(asset.headers['referrer-policy'], 'no-referrer');

    const webFallback = await request(port, '/');
    assert.equal(webFallback.status, 200, 'the browser app fallback should be served');
    assert.match(webFallback.body, /WEB_FALLBACK/);
    assert.equal(webFallback.headers['x-content-type-options'], 'nosniff');

    const androidManifest = await request(port, '/', { 'expo-platform': 'android' });
    assert.equal(androidManifest.status, 200);
    assert.equal(androidManifest.headers['expo-protocol-version'], '1');
    assert.deepEqual(JSON.parse(androidManifest.body), { platform: 'android' });

    const iosManifest = await request(port, '/manifest', { 'expo-platform': 'ios' });
    assert.equal(iosManifest.status, 200);
    assert.deepEqual(JSON.parse(iosManifest.body), { platform: 'ios' });

    const unsupportedPlatform = await request(port, '/', {
      'expo-platform': '../../outside-canary.txt',
    });
    assert.equal(
      unsupportedPlatform.headers['expo-protocol-version'],
      undefined,
      'unsupported platform values must not select a manifest path',
    );
    assert.doesNotMatch(unsupportedPlatform.body, new RegExp(canary));

    const traversal = await request(port, '/%2e%2e%2foutside-canary.txt');
    assert.equal(traversal.status, 403, 'a path escaping the static root should be forbidden');
    assert.doesNotMatch(traversal.body, new RegExp(canary));

    const doubleEncodedTraversal = await request(
      port,
      '/%252e%252e%252foutside-canary.txt',
    );
    assert.notEqual(doubleEncodedTraversal.status, 200);
    assert.doesNotMatch(doubleEncodedTraversal.body, new RegExp(canary));

    const backslashTraversal = await request(port, '/%5c..%5coutside-canary.txt');
    assert.equal(backslashTraversal.status, 400, 'backslash paths should be rejected consistently across platforms');

    const symlinkEscape = await request(port, '/assets/external/outside-canary.txt');
    assert.notEqual(symlinkEscape.status, 200, 'a symlink resolving outside the bundle must not be served');
    assert.doesNotMatch(symlinkEscape.body, new RegExp(canary));

    const malformedEncoding = await request(port, '/%E0%A4%A');
    assert.equal(malformedEncoding.status, 400, 'malformed percent-encoding should be rejected');

    const missingHost = await rawRequest(
      port,
      'GET / HTTP/1.0\r\nConnection: close\r\n\r\n',
    );
    assert.equal(missingHost.status, 400, 'a request without Host should be rejected');
    assert.match(missingHost.raw, /x-content-type-options: nosniff/i);

    const malformedHost = await rawRequest(
      port,
      'GET / HTTP/1.1\r\nHost: bad host\r\nConnection: close\r\n\r\n',
    );
    assert.equal(malformedHost.status, 400, 'a malformed Host should be rejected');

    const unlistedHost = await request(port, '/', { host: 'attacker.example' });
    assert.equal(unlistedHost.status, 400, 'a Host outside the configured allowlist should be rejected');

    const untrustedForwardedHeaders = await request(port, '/expo-go', {
      'x-forwarded-host': 'attacker.example',
      'x-forwarded-proto': 'javascript',
    });
    assert.equal(untrustedForwardedHeaders.status, 200);
    assert.match(untrustedForwardedHeaders.body, /href="exps:\/\/127\.0\.0\.1(?::\d+)?"/);
    assert.doesNotMatch(untrustedForwardedHeaders.body, /attacker\.example|javascript:/);

    const invalidTarget = await rawRequest(
      port,
      'GET http://attacker.example/ HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n',
    );
    assert.equal(invalidTarget.status, 400, 'absolute-form request targets should be rejected');

    const trustedProxyServer = bundleServer.createServer({
      staticRoot,
      webRoot,
      requestBasePath: '/proxy',
      allowedHosts: ['127.0.0.1', 'trusted.example'],
      trustProxyHeaders: true,
    });
    try {
      trustedProxyServer.listen(0, '127.0.0.1');
      await once(trustedProxyServer, 'listening');
      const trustedPort = trustedProxyServer.address().port;
      const trustedLanding = await request(trustedPort, '/proxy/expo-go', {
        'x-forwarded-host': 'trusted.example',
        'x-forwarded-proto': 'https',
      });
      assert.equal(trustedLanding.status, 200);
      assert.match(trustedLanding.body, /href="exps:\/\/trusted\.example\/proxy"/);

      const blockedForwardedHost = await request(trustedPort, '/proxy/expo-go', {
        'x-forwarded-host': 'attacker.example',
        'x-forwarded-proto': 'https',
      });
      assert.equal(blockedForwardedHost.status, 400, 'unlisted forwarded hosts should be rejected');

      const blockedForwardedProtocol = await request(trustedPort, '/proxy/expo-go', {
        'x-forwarded-host': 'trusted.example',
        'x-forwarded-proto': 'javascript',
      });
      assert.equal(blockedForwardedProtocol.status, 400, 'non-HTTP forwarded protocols should be rejected');
    } finally {
      if (trustedProxyServer.listening) {
        trustedProxyServer.close();
        await once(trustedProxyServer, 'close');
      }
    }

    const canonicalServer = bundleServer.createServer({
      staticRoot,
      webRoot,
      requestBasePath: '',
      allowedHosts: ['127.0.0.1'],
      publicHost: 'canonical.example',
    });
    try {
      canonicalServer.listen(0, '127.0.0.1');
      await once(canonicalServer, 'listening');
      const canonicalLanding = await request(
        canonicalServer.address().port,
        '/expo-go',
        { 'x-forwarded-host': 'attacker.example' },
      );
      assert.equal(canonicalLanding.status, 200);
      assert.match(canonicalLanding.body, /href="exps:\/\/canonical\.example"/);
      assert.doesNotMatch(canonicalLanding.body, /attacker\.example/);
    } finally {
      if (canonicalServer.listening) {
        canonicalServer.close();
        await once(canonicalServer, 'close');
      }
    }

    console.log('PASS: valid bundle assets and platform manifests are served.');
    console.log('PASS: malformed hosts/targets, untrusted forwarded headers, traversal, and symlink escapes are rejected.');
    console.log('PASS: trusted proxy settings and response security headers behave as configured.');
    console.log('PASS: the outside-bundle canary was never returned.');
  } finally {
    if (server.listening) {
      server.close();
      await once(server, 'close');
    }
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
