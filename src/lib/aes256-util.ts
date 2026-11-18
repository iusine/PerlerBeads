/**
 * Web Crypto AES-GCM 工具，用来加密浏览器里缓存的 .pem 私钥。
 * 与 Blog-Yihe 的思路一致：口令来自 NEXT_PUBLIC_BEAD_ENCRYPT_KEY。
 */
const enc = new TextEncoder();
const dec = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 120000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** 输出格式：v1.<salt>.<iv>.<ciphertext>，均为 base64。 */
export async function encrypt(plain: string, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, enc.encode(plain));
  return ['v1', toBase64(salt), toBase64(iv), toBase64(new Uint8Array(data))].join('.');
}

export async function decrypt(payload: string, passphrase: string): Promise<string> {
  const parts = payload.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') throw new Error('缓存格式不正确');
  const salt = fromBase64(parts[1]);
  const iv = fromBase64(parts[2]);
  const cipher = fromBase64(parts[3]);
  const key = await deriveKey(passphrase, salt);
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, cipher as BufferSource);
  return dec.decode(data);
}
