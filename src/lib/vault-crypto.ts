// Encryption for secret fields. Runs in the browser — the passphrase and the
// key never leave it — and in Node (tests, scripts) through the same Web
// Crypto API.
//
//   passphrase --PBKDF2-SHA256 (600k rounds, random salt)--> AES-256-GCM key
//
// Each secret is encrypted on its own with a fresh 96-bit nonce (`iv`). The
// vault row stores the salt, the round count and CHECK encrypted with the key:
// decrypting it tells a right passphrase from a wrong one (GCM's tag fails).

export const KDF = "PBKDF2-SHA256";
export const ITERATIONS = 600_000;
export const MIN_PASSPHRASE = 8;
const CHECK = "locker-vault-v1";

export type VaultParams = {
  kdf: string;
  iterations: number;
  salt: string;
  checkIv: string;
  checkValue: string;
};

export type Encrypted = { iv: string; value: string };

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export async function deriveKey(passphrase: string, salt: string, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: fromBase64(salt), iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false, // not extractable: the raw key can't be read back out, even by page code
    ["encrypt", "decrypt"]
  );
}

export async function encryptText(key: CryptoKey, text: string): Promise<Encrypted> {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(text));
  return { iv: toBase64(iv), value: toBase64(new Uint8Array(ct)) };
}

/** Throws if the key is wrong or the data was altered. */
export async function decryptText(key: CryptoKey, iv: string, value: string): Promise<string> {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, key, fromBase64(value));
  return dec.decode(pt);
}

/** A new vault for this passphrase: the params to store, and the key to use now. */
export async function createVault(passphrase: string): Promise<{ params: VaultParams; key: CryptoKey }> {
  const salt = toBase64(randomBytes(16));
  const key = await deriveKey(passphrase, salt, ITERATIONS);
  const check = await encryptText(key, CHECK);
  return { params: { kdf: KDF, iterations: ITERATIONS, salt, checkIv: check.iv, checkValue: check.value }, key };
}

/** The key if the passphrase is right, otherwise null. */
export async function openVault(params: VaultParams, passphrase: string): Promise<CryptoKey | null> {
  if (params.kdf !== KDF) throw new Error(`Unsupported key derivation: ${params.kdf}`);
  const key = await deriveKey(passphrase, params.salt, params.iterations);
  try {
    return (await decryptText(key, params.checkIv, params.checkValue)) === CHECK ? key : null;
  } catch {
    return null;
  }
}

/**
 * What a locked secret shows: the last 4 characters of a long value (a card or
 * account number), like a bank statement does. Short values (a CVV, a PIN) and
 * anything that isn't a number-like string get no hint at all.
 */
export function maskHint(value: string): string | null {
  const compact = value.replace(/[\s-]/g, "");
  if (compact.length < 8 || !/^[A-Za-z0-9]+$/.test(compact) || !/\d{4}$/.test(compact)) return null;
  return `••${compact.slice(-4)}`;
}

// ---- shape checks, shared with the server's validation
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
export const isIv = (v: unknown): v is string => typeof v === "string" && v.length === 16 && B64.test(v);
// GCM output is at least the 16-byte tag; cap at ~8 KB of plaintext.
export const isCiphertext = (v: unknown): v is string =>
  typeof v === "string" && v.length >= 24 && v.length <= 11_000 && B64.test(v);
export const isMaskHint = (v: unknown): v is string => typeof v === "string" && /^••[A-Za-z0-9]{4}$/.test(v);
