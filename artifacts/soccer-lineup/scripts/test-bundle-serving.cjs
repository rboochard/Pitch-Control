const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { once } = require('node:events');
const bundleServer = require('../server/serve.js');

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-control-bundle-test-'));
const staticRoot = path.join(tempRoot, 'static-build');
const webRoot = path.join(tempRoot, 'web-build');
const canary = 'OUTSIDE_BUNDLE_MUST_NEVER_BE_SERVED';
const canaryPath = path.join(tempRoot, 'outside-canary.txt');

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

async function main() {
  writeFixture(path.join(staticRoot, 'assets', 'known.txt'), 'KNOWN_BUNDLE_ASSET');
  writeFixture(path.join(staticRoot, 'android', 'manifest.json'), '{"platform":"android"}');
  writeFixture(path.join(staticRoot, 'ios', 'manifest.json'), '{"platform":"ios"}');
  writeFixture(path.join(webRoot, 'index.html'), '<main>WEB_FALLBACK</main>');
  fs.writeFileSync(canaryPath, canary);

  const server = bundleServer.createServer({
    staticRoot,
    webRoot,
    requestBasePath: '',
  });

  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address();

    const asset = await request(port, '/assets/known.txt');
    assert.equal(asset.status, 200, 'a valid native bundle asset should be served');
    assert.equal(asset.body, 'KNOWN_BUNDLE_ASSET');

    const webFallback = await request(port, '/');
    assert.equal(webFallback.status, 200, 'the browser app fallback should be served');
    assert.match(webFallback.body, /WEB_FALLBACK/);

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

    const malformedEncoding = await request(port, '/%E0%A4%A');
    assert.equal(malformedEncoding.status, 400, 'malformed percent-encoding should be rejected');

    console.log('PASS: valid bundle assets and platform manifests are served.');
    console.log('PASS: unsupported platforms, traversal paths, and malformed encodings are rejected.');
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
