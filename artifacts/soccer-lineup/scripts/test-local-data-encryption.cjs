// Local data encryption: the native worker path and the JavaScript fallback.
// Run: pnpm run test:local-data-encryption
const assert = require('node:assert/strict');
const nodeCrypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const MANIFEST_KEY_NAME = 'pitch-control-local-data-key-v1';
const ENVELOPE_FORMAT = 'pitch-control-encrypted-local-data';
const UNSUPPORTED_FORMAT_MESSAGE =
  'This encrypted local data format is not supported. Existing data was not changed.';
const DECRYPT_FAILED_MESSAGE =
  'Local data could not be decrypted. It has been left intact.';

function encryptEnvelope(plaintext, key, associatedData) {
  const nonce = nodeCrypto.randomBytes(12);
  const cipher = nodeCrypto.createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(Buffer.from(associatedData, 'utf8'));
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  return JSON.stringify({
    format: ENVELOPE_FORMAT,
    version: 1,
    cipher: 'AES-256-GCM',
    nonce: nonce.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  });
}

function decryptEnvelope(serialized, key, associatedData) {
  const parsed = JSON.parse(serialized);
  if (parsed.version !== 1 || parsed.cipher !== 'AES-256-GCM') {
    throw new Error(UNSUPPORTED_FORMAT_MESSAGE);
  }
  const data = Buffer.from(parsed.ciphertext, 'base64');
  const tag = data.subarray(data.length - 16);
  const body = data.subarray(0, data.length - 16);
  const decipher = nodeCrypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(parsed.nonce, 'base64'),
  );
  decipher.setAAD(Buffer.from(associatedData, 'utf8'));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
}

function fallbackGcm(key, nonce, associatedData) {
  const keyBytes = Buffer.from(key);
  const nonceBytes = Buffer.from(nonce);
  const aad = Buffer.from(associatedData);
  return {
    encrypt(bytes) {
      const cipher = nodeCrypto.createCipheriv('aes-256-gcm', keyBytes, nonceBytes);
      cipher.setAAD(aad);
      return new Uint8Array(Buffer.concat([
        cipher.update(Buffer.from(bytes)),
        cipher.final(),
        cipher.getAuthTag(),
      ]));
    },
    decrypt(bytes) {
      const data = Buffer.from(bytes);
      const tag = data.subarray(data.length - 16);
      const body = data.subarray(0, data.length - 16);
      const decipher = nodeCrypto.createDecipheriv('aes-256-gcm', keyBytes, nonceBytes);
      decipher.setAAD(aad);
      decipher.setAuthTag(tag);
      return new Uint8Array(Buffer.concat([decipher.update(body), decipher.final()]));
    },
  };
}

function openEncryption({ platform = 'android', native = true, secureValues = new Map() } = {}) {
  const moduleFile = path.resolve(__dirname, '..', 'data/localDataEncryption.ts');
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(moduleFile, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const calls = [];
  let randomCalls = 0;
  let nativeCrypto;
  if (native) {
    nativeCrypto = {
      async encrypt(plaintext, keyBase64, associatedData) {
        calls.push('encrypt');
        return encryptEnvelope(plaintext, Buffer.from(keyBase64, 'base64'), associatedData);
      },
      async decrypt(serialized, keyBase64, associatedData) {
        calls.push('decrypt');
        return decryptEnvelope(serialized, Buffer.from(keyBase64, 'base64'), associatedData);
      },
    };
  }
  vm.runInNewContext(source, {
    module,
    exports: module.exports,
    Buffer,
    Date,
    Error,
    Int16Array,
    JSON,
    Map,
    Math,
    Number,
    Object,
    Promise,
    RegExp,
    Set,
    String,
    Uint8Array,
    decodeURIComponent,
    encodeURIComponent,
    escape,
    unescape,
    require(name) {
      if (name === '@noble/ciphers/aes.js') return { gcm: fallbackGcm };
      if (name === 'expo-crypto') {
        return {
          async getRandomBytesAsync(size) {
            randomCalls += 1;
            return Uint8Array.from({ length: size }, (_unused, index) => (index + randomCalls) % 255);
          },
        };
      }
      if (name === 'expo-secure-store') {
        return {
          WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'device-only',
          async getItemAsync(key) {
            return secureValues.has(key) ? secureValues.get(key) : null;
          },
          async setItemAsync(key, value) {
            secureValues.set(key, value);
          },
        };
      }
      if (name === 'react-native') {
        return {
          Platform: { OS: platform },
          NativeModules: nativeCrypto ? { LocalDataCrypto: nativeCrypto } : {},
        };
      }
      throw new Error('Unexpected import in test: ' + name);
    },
  }, { filename: moduleFile });
  return { module: module.exports, calls, secureValues };
}

let passed = 0;
function ok(label) {
  passed += 1;
  console.log('ok - ' + label);
}

async function main() {
  // Android uses the native worker for encryption and decryption.
  const nativeStore = openEncryption();
  const plaintext = '{"players":[{"firstName":"Ada"}]}';
  const sealed = await nativeStore.module.encryptLocalData(plaintext, 'active-core');
  assert.equal(nativeStore.calls.join(','), 'encrypt', 'encrypt uses the native module');
  assert.equal(sealed.startsWith('{"format":"' + ENVELOPE_FORMAT + '"'), true, 'envelope format kept');
  const storedKey = nativeStore.secureValues.get(MANIFEST_KEY_NAME);
  assert.equal(Buffer.from(storedKey, 'base64').length, 32, '32 byte key saved');
  const opened = await nativeStore.module.decryptLocalData(sealed, 'active-core');
  assert.equal(opened, plaintext, 'round trip keeps the text');
  assert.equal(nativeStore.calls.join(','), 'encrypt,decrypt', 'decrypt uses the native module');
  ok('native encryption path round trips and keeps the envelope format');

  // An encrypted envelope made with another key must fail with the safe message.
  await assert.rejects(
    nativeStore.module.decryptLocalData(sealed, 'other-slice'),
    new RegExp(DECRYPT_FAILED_MESSAGE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
  );
  ok('a wrong associated data key gives the safe decrypt error');

  // Unsupported envelope versions keep their own error message.
  const futureEnvelope = JSON.stringify({
    format: ENVELOPE_FORMAT,
    version: 2,
    cipher: 'AES-256-GCM',
    nonce: 'AAAA',
    ciphertext: 'AAAA',
  });
  await assert.rejects(
    nativeStore.module.decryptLocalData(futureEnvelope),
    new RegExp(UNSUPPORTED_FORMAT_MESSAGE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
  );
  ok('an unsupported envelope version keeps its own error');

  // Old plain data does not need a key or the native module.
  const plainStore = openEncryption();
  const legacy = '{"players":[]}';
  assert.equal(await plainStore.module.decryptLocalData(legacy), legacy);
  assert.equal(plainStore.calls.length, 0, 'native module not called for plain data');
  assert.equal(plainStore.secureValues.size, 0, 'key not read for plain data');
  ok('plain legacy data bypasses encryption and key reads');

  // A build without the native module still encrypts in JavaScript.
  const fallbackStore = openEncryption({ native: false });
  const fallbackSealed = await fallbackStore.module.encryptLocalData(plaintext, 'active-core');
  assert.equal(fallbackSealed.startsWith('{"format":"' + ENVELOPE_FORMAT + '"'), true);
  assert.equal(await fallbackStore.module.decryptLocalData(fallbackSealed, 'active-core'), plaintext);
  ok('JavaScript fallback still encrypts and decrypts');

  // Web keeps data as plain JSON.
  const webStore = openEncryption({ platform: 'web' });
  assert.equal(await webStore.module.encryptLocalData(plaintext), plaintext);
  assert.equal(await webStore.module.decryptLocalData(plaintext), plaintext);
  assert.equal(webStore.calls.length, 0);
  ok('web keeps data as plain JSON');
}

main()
  .then(() => {
    console.log(passed + ' checks passed');
  })
  .catch((error) => {
    console.error('FAILED: ' + (error && error.message ? error.message : error));
    process.exitCode = 1;
  });
