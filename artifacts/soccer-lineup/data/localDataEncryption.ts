import { gcm } from '@noble/ciphers/aes.js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ENVELOPE_FORMAT = 'pitch-control-encrypted-local-data';
const ENVELOPE_VERSION = 1;
const KEY_NAME = 'pitch-control-local-data-key-v1';
const AUTHENTICATED_DATA = 'pitch-control.local-data.v1';
const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

interface EncryptedLocalData {
  format: typeof ENVELOPE_FORMAT;
  version: typeof ENVELOPE_VERSION;
  cipher: 'AES-256-GCM';
  nonce: string;
  ciphertext: string;
}

let nativeKeyRequest: Promise<Uint8Array> | null = null;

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
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new Error('Encrypted local data has an invalid encoding.');
  }
  const outputLength = Math.floor((value.length * 3) / 4) - (value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0);
  const bytes = new Uint8Array(outputLength);
  let outputIndex = 0;
  for (let index = 0; index < value.length; index += 4) {
    const first = BASE64_ALPHABET.indexOf(value[index]);
    const second = BASE64_ALPHABET.indexOf(value[index + 1]);
    const third = value[index + 2] === '=' ? 0 : BASE64_ALPHABET.indexOf(value[index + 2]);
    const fourth = value[index + 3] === '=' ? 0 : BASE64_ALPHABET.indexOf(value[index + 3]);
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
    return await nativeKeyRequest;
  } finally {
    nativeKeyRequest = null;
  }
}

function isEncryptedEnvelope(value: unknown): value is EncryptedLocalData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return record.format === ENVELOPE_FORMAT;
}

export async function encryptLocalData(
  plaintext: string,
  associatedData = AUTHENTICATED_DATA,
): Promise<string> {
  if (Platform.OS === 'web') return plaintext;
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
    throw new Error('This encrypted local data format is not supported. Existing data was not changed.');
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
    throw new Error('Local data could not be decrypted. It has been left intact.');
  }
}
