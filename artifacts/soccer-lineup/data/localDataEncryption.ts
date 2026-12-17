import { gcm } from '@noble/ciphers/aes.js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { NativeModules, Platform } from 'react-native';

const ENVELOPE_FORMAT = 'pitch-control-encrypted-local-data';
const ENVELOPE_PREFIX = `{"format":"${ENVELOPE_FORMAT}"`;
const ENVELOPE_VERSION = 1;
const KEY_NAME = 'pitch-control-local-data-key-v1';
const AUTHENTICATED_DATA = 'pitch-control.local-data.v1';
const UNSUPPORTED_FORMAT_MESSAGE =
  'This encrypted local data format is not supported. Existing data was not changed.';
const DECRYPT_FAILED_MESSAGE =
  'Local data could not be decrypted. It has been left intact.';
const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Reverse lookup for decoding: character code to 6-bit value, or -1 when invalid. */
const BASE64_VALUES = (() => {
  const table = new Int16Array(128).fill(-1);
  for (let index = 0; index < BASE64_ALPHABET.length; index += 1) {
    table[BASE64_ALPHABET.charCodeAt(index)] = index;
  }
  return table;
})();

interface EncryptedLocalData {
  format: typeof ENVELOPE_FORMAT;
  version: typeof ENVELOPE_VERSION;
  cipher: 'AES-256-GCM';
  nonce: string;
  ciphertext: string;
}

type NativeLocalDataCrypto = {
  encrypt(plaintext: string, keyBase64: string, associatedData: string): Promise<string>;
  decrypt(serialized: string, keyBase64: string, associatedData: string): Promise<string>;
};

// Android does the AES-GCM, UTF-8 and base64 work on a native worker thread.
// Other platforms and builds without the native module use the JavaScript path.
const nativeCrypto = Platform.OS === 'android'
  ? (NativeModules.LocalDataCrypto as NativeLocalDataCrypto | undefined)
  : undefined;

let nativeKeyRequest: Promise<Uint8Array> | null = null;
// SecureStore reads cost a Keystore round-trip. Keep the key for this session so
// each saved slice does not pay for it again.
let cachedNativeKey: Uint8Array | null = null;

function base64Value(code: number): number {
  return code >= 0 && code < 128 ? BASE64_VALUES[code] : -1;
}

function encodeBase64(bytes: Uint8Array): string {
  let result = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    result += BASE64_ALPHABET[first >> 2];
    result += BASE64_ALPHABET[((first & 3) << 4) | ((second ?? 0) >> 4)];
    result += second === undefined
      ? '=='
      : BASE64_ALPHABET[((second & 15) << 2) | ((third ?? 0) >> 6)];
    if (second !== undefined) {
      result += third === undefined ? '=' : BASE64_ALPHABET[third & 63];
    }
  }
  return result;
}

function decodeBase64(value: string): Uint8Array {
  const length = value.length;
  if (length === 0) return new Uint8Array(0);
  if (length % 4 !== 0) {
    throw new Error('Encrypted local data has an invalid encoding.');
  }
  let padding = 0;
  if (value.charCodeAt(length - 1) === 61) padding += 1;
  if (padding === 1 && value.charCodeAt(length - 2) === 61) padding += 1;
  const outputLength = (length * 3) / 4 - padding;
  const bodyLength = length - padding;
  const bytes = new Uint8Array(outputLength);
  let outputIndex = 0;
  for (let index = 0; index < length; index += 4) {
    const first = base64Value(value.charCodeAt(index));
    const second = index + 1 < bodyLength ? base64Value(value.charCodeAt(index + 1)) : 0;
    const third = index + 2 < bodyLength ? base64Value(value.charCodeAt(index + 2)) : 0;
    const fourth = index + 3 < bodyLength ? base64Value(value.charCodeAt(index + 3)) : 0;
    if (first < 0 || second < 0 || third < 0 || fourth < 0) {
      throw new Error('Encrypted local data has an invalid encoding.');
    }
    if (outputIndex < outputLength) bytes[outputIndex++] = (first << 2) | (second >> 4);
    if (outputIndex < outputLength) bytes[outputIndex++] = ((second & 15) << 4) | (third >> 2);
    if (outputIndex < outputLength) bytes[outputIndex++] = ((third & 3) << 6) | fourth;
  }
  return bytes;
}

function encodeUtf8(value: string): Uint8Array {
  const encoded = unescape(encodeURIComponent(value));
  const bytes = new Uint8Array(encoded.length);
  for (let index = 0; index < encoded.length; index += 1) {
    bytes[index] = encoded.charCodeAt(index);
  }
  return bytes;
}

function decodeUtf8(bytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return decodeURIComponent(escape(binary));
}

async function readNativeKey(create: boolean): Promise<Uint8Array> {
  if (cachedNativeKey) return cachedNativeKey;
  if (nativeKeyRequest) return nativeKeyRequest;
  nativeKeyRequest = (async () => {
    const storedKey = await SecureStore.getItemAsync(KEY_NAME);
    if (storedKey) {
      const key = decodeBase64(storedKey);
      if (key.length !== 32) throw new Error('The local encryption key is invalid.');
      return key;
    }
    if (!create) throw new Error('The local encryption key is missing. Existing data was not changed.');
    const key = await Crypto.getRandomBytesAsync(32);
    await SecureStore.setItemAsync(KEY_NAME, encodeBase64(key), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return key;
  })();
  try {
    const key = await nativeKeyRequest;
    cachedNativeKey = key;
    return key;
  } finally {
    nativeKeyRequest = null;
  }
}

function isEncryptedEnvelope(value: unknown): value is EncryptedLocalData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return record.format === ENVELOPE_FORMAT;
}

function nativeErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && typeof (error as { message?: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return '';
}

export async function encryptLocalData(
  plaintext: string,
  associatedData = AUTHENTICATED_DATA,
): Promise<string> {
  if (Platform.OS === 'web') return plaintext;
  if (nativeCrypto) {
    const key = await readNativeKey(true);
    return nativeCrypto.encrypt(plaintext, encodeBase64(key), associatedData);
  }
  const nonce = await Crypto.getRandomBytesAsync(12);
  const plaintextBytes = encodeUtf8(plaintext);
  const encrypted = gcm(
    await readNativeKey(true),
    nonce,
    encodeUtf8(associatedData),
  ).encrypt(plaintextBytes);
  return JSON.stringify({
    format: ENVELOPE_FORMAT,
    version: ENVELOPE_VERSION,
    cipher: 'AES-256-GCM',
    nonce: encodeBase64(nonce),
    ciphertext: encodeBase64(encrypted),
  } satisfies EncryptedLocalData);
}

export async function decryptLocalData(
  serialized: string,
  associatedData = AUTHENTICATED_DATA,
): Promise<string> {
  if (Platform.OS === 'web') return serialized;
  if (nativeCrypto && serialized.startsWith(ENVELOPE_PREFIX)) {
    const key = await readNativeKey(false);
    try {
      return await nativeCrypto.decrypt(serialized, encodeBase64(key), associatedData);
    } catch (error) {
      const message = nativeErrorMessage(error);
      if (message === UNSUPPORTED_FORMAT_MESSAGE || message === DECRYPT_FAILED_MESSAGE) {
        throw new Error(message);
      }
      throw new Error(DECRYPT_FAILED_MESSAGE);
    }
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    return serialized;
  }
  if (!isEncryptedEnvelope(parsed)) return serialized;
  if (
    parsed.version !== ENVELOPE_VERSION ||
    parsed.cipher !== 'AES-256-GCM' ||
    typeof parsed.nonce !== 'string' ||
    typeof parsed.ciphertext !== 'string'
  ) {
    throw new Error(UNSUPPORTED_FORMAT_MESSAGE);
  }
  try {
    const nonce = decodeBase64(parsed.nonce);
    const ciphertext = decodeBase64(parsed.ciphertext);
    if (nonce.length !== 12 || ciphertext.length < 16) {
      throw new Error('Encrypted local data is incomplete.');
    }
    const plaintext = gcm(
      await readNativeKey(false),
      nonce,
      encodeUtf8(associatedData),
    ).decrypt(ciphertext);
    return decodeUtf8(plaintext);
  } catch {
    throw new Error(DECRYPT_FAILED_MESSAGE);
  }
}
