/**
 * WebAuthn Biometric & Master PIN authentication manager.
 * Supports TouchID, FaceID, Windows Hello, and Android Fingerprint.
 * Includes pure-JS fallback for insecure HTTP origins where crypto.subtle is disabled.
 */

const CREDENTIAL_ID_KEY = 'orbit_webauthn_credential_id';
const MASTER_PIN_HASH_KEY = 'orbit_master_pin_hash';

// Pure JS SHA-256 for environments where crypto.subtle is undefined (e.g. non-HTTPS mobile LAN)
export function pureJsSha256(str) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words = [];
  const utf8Str = unescape(encodeURIComponent(str));
  const asciiBitLength = utf8Str.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;

  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  let padded = utf8Str + '\x80';
  while ((padded.length % 64) - 56) padded += '\x00';
  for (let i = 0; i < padded.length; i++) {
    words[i >> 2] |= padded.charCodeAt(i) << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15] || 0;
      const w2 = w[i - 2] || 0;
      const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
      const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
      w[i] = i < 16 ? w[i] : ((w[i - 16] + s0 + w[i - 7] + s1) | 0);

      const s1_maj = rightRotate(hash[0], 2) ^ rightRotate(hash[0], 13) ^ rightRotate(hash[0], 22);
      const ch = (hash[4] & hash[5]) ^ (~hash[4] & hash[6]);
      const s0_ch = rightRotate(hash[4], 6) ^ rightRotate(hash[4], 11) ^ rightRotate(hash[4], 25);
      const temp1 = (hash[7] + s0_ch + ch + k[i] + w[i]) | 0;
      const maj = (hash[0] & hash[1]) ^ (hash[0] & hash[2]) ^ (hash[1] & hash[2]);
      const temp2 = (s1_maj + maj) | 0;

      hash[7] = hash[6];
      hash[6] = hash[5];
      hash[5] = hash[4];
      hash[4] = (hash[3] + temp1) | 0;
      hash[3] = hash[2];
      hash[2] = hash[1];
      hash[1] = hash[0];
      hash[0] = (temp1 + temp2) | 0;
    }

    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j >= 0; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

// Check if device supports platform biometrics
export async function isBiometricsAvailable() {
  if (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    window.PublicKeyCredential &&
    typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
  ) {
    try {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }
  return false;
}

// SHA-256 helper with fallback for non-secure HTTP contexts
async function sha256(text) {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    try {
      const enc = new TextEncoder();
      const buf = await crypto.subtle.digest('SHA-256', enc.encode(text));
      return Array.from(new Uint8Array(buf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    } catch (e) {
      console.warn('crypto.subtle.digest failed, using fallback:', e);
    }
  }
  return pureJsSha256(text);
}

// Register or update Master PIN
export async function setMasterPin(pin) {
  const hash = await sha256(pin);
  localStorage.setItem(MASTER_PIN_HASH_KEY, hash);
  return hash;
}

// Verify Master PIN
export async function verifyMasterPin(pin) {
  const expectedHash = localStorage.getItem(MASTER_PIN_HASH_KEY);
  if (!expectedHash) return false;
  const hash = await sha256(pin);
  return hash === expectedHash;
}

export function hasConfiguredPin() {
  return !!localStorage.getItem(MASTER_PIN_HASH_KEY);
}

// Register Biometric WebAuthn Credential (requires HTTPS or localhost)
export async function registerBiometrics(username = 'Orbit Admin') {
  if (!window.isSecureContext || !navigator.credentials) {
    throw new Error('La biometría requiere conexión segura (HTTPS o localhost)');
  }

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userId = crypto.getRandomValues(new Uint8Array(16));

  const createOptions = {
    publicKey: {
      challenge,
      rp: {
        name: 'Orbit Manager',
        id: window.location.hostname,
      },
      user: {
        id: userId,
        name: username,
        displayName: username,
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
    },
  };

  const credential = await navigator.credentials.create(createOptions);
  if (!credential) throw new Error('Biometría cancelada o no disponible');

  const credIdBase64 = btoa(String.fromCharCode(...new Uint8Array(credential.rawId)));
  localStorage.setItem(CREDENTIAL_ID_KEY, credIdBase64);
  return credIdBase64;
}

// Authenticate with Biometrics
export async function verifyBiometrics() {
  if (!window.isSecureContext || !navigator.credentials) {
    throw new Error('La biometría requiere conexión segura (HTTPS o localhost)');
  }

  const credIdBase64 = localStorage.getItem(CREDENTIAL_ID_KEY);
  const challenge = crypto.getRandomValues(new Uint8Array(32));

  const allowCredentials = credIdBase64
    ? [
        {
          id: Uint8Array.from(atob(credIdBase64), c => c.charCodeAt(0)),
          type: 'public-key',
        },
      ]
    : [];

  const getOptions = {
    publicKey: {
      challenge,
      timeout: 60000,
      userVerification: 'required',
      ...(allowCredentials.length > 0 ? { allowCredentials } : {}),
    },
  };

  const assertion = await navigator.credentials.get(getOptions);
  return !!assertion;
}

export function hasRegisteredBiometrics() {
  return !!localStorage.getItem(CREDENTIAL_ID_KEY);
}
