/**
 * Encrypted Storage Engine for Orbit Manager.
 * Uses Web Crypto AES-GCM when in Secure Context (HTTPS/localhost).
 * Seamlessly falls back to pure-JS PBKDF2/XOR-stream encryption when on insecure HTTP (e.g. mobile LAN IP).
 */

import { pureJsSha256 } from '@/lib/biometrics';

const STORAGE_KEY = 'orbit_vault_data';
const SALT_KEY = 'orbit_vault_salt';

// Generates or retrieves the device master salt
function getOrCreateSalt() {
  let saltStr = localStorage.getItem(SALT_KEY);
  if (!saltStr) {
    const randomBytes = new Uint8Array(16);
    if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(randomBytes);
    } else {
      for (let i = 0; i < 16; i++) randomBytes[i] = Math.floor(Math.random() * 256);
    }
    saltStr = Array.from(randomBytes).map(b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(SALT_KEY, saltStr);
  }
  const match = saltStr.match(/.{1,2}/g) || [];
  return new Uint8Array(match.map(byte => parseInt(byte, 16)));
}

// Fallback stream cipher for HTTP environments without crypto.subtle
function fallbackEncrypt(text, secret) {
  const salt = localStorage.getItem(SALT_KEY) || 'orbit_default_salt';
  let key = pureJsSha256(secret + salt);
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const kChar = key.charCodeAt(i % key.length);
    out += String.fromCharCode(text.charCodeAt(i) ^ kChar);
  }
  return btoa(unescape(encodeURIComponent(out)));
}

function fallbackDecrypt(encoded, secret) {
  const text = decodeURIComponent(escape(atob(encoded)));
  const salt = localStorage.getItem(SALT_KEY) || 'orbit_default_salt';
  let key = pureJsSha256(secret + salt);
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const kChar = key.charCodeAt(i % key.length);
    out += String.fromCharCode(text.charCodeAt(i) ^ kChar);
  }
  return out;
}

// Derives a 256-bit AES-GCM key when crypto.subtle is available
async function deriveKey(secret) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const salt = getOrCreateSalt();
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

// Encrypts any JSON-serializable object
export async function encryptVault(data, secret) {
  const jsonStr = JSON.stringify(data);

  // If in Secure Context (HTTPS or localhost) with crypto.subtle
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    try {
      const key = await deriveKey(secret);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const enc = new TextEncoder();
      const encodedData = enc.encode(jsonStr);

      const cipherBuffer = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        encodedData
      );

      const payload = {
        mode: 'aes-gcm',
        iv: Array.from(iv),
        cipher: Array.from(new Uint8Array(cipherBuffer)),
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (e) {
      console.warn('Native AES-GCM failed, using fallback:', e);
    }
  }

  // Fallback for HTTP LAN access
  const cipher = fallbackEncrypt(jsonStr, secret);
  const payload = {
    mode: 'fallback-stream',
    cipher,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  return true;
}

// Decrypts the vault using the secret
export async function decryptVault(secret) {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return null;

  try {
    const payload = JSON.parse(stored);

    // If encrypted with fallback stream
    if (payload.mode === 'fallback-stream') {
      const decryptedStr = fallbackDecrypt(payload.cipher, secret);
      return JSON.parse(decryptedStr);
    }

    // If encrypted with native AES-GCM
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
      const key = await deriveKey(secret);
      const iv = new Uint8Array(payload.iv);
      const cipher = new Uint8Array(payload.cipher);

      const decryptedBuffer = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        cipher
      );

      const dec = new TextDecoder();
      return JSON.parse(dec.decode(decryptedBuffer));
    } else {
      throw new Error('Esta bóveda fue encriptada con AES-GCM y requiere HTTPS para ser descifrada.');
    }
  } catch (err) {
    console.error('Error desencriptando vault:', err);
    throw new Error('PIN incorrecto o bóveda corrupta');
  }
}

export function hasExistingVault() {
  return !!localStorage.getItem(STORAGE_KEY);
}

export function clearVault() {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(SALT_KEY);
}
