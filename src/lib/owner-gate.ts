/**
 * 站长入口密码门。
 * 源码中不保存明文密码，只保存「固定盐 + 密码」的摘要；
 * 校验时用同样的算法计算输入摘要后比对。
 */

const SALT = 'pb-owner-2026-';
const PASSWORD_DIGEST = '6bb43c5b37edcc20';
const UNLOCK_KEY = 'pb.ownerUnlocked';

function digest(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i) + round * 17 + i;
      h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (code + round), 0x85ebca6b) >>> 0;
      h2 = ((h2 << 13) | (h2 >>> 19)) >>> 0;
    }
    h1 = (h1 ^ (h1 >>> 15)) >>> 0;
    h2 = (h2 ^ (h2 >>> 13)) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

export function verifyOwnerPassword(input: string): boolean {
  return digest(SALT + input.trim()) === PASSWORD_DIGEST;
}

/** 解锁态只在本次标签会话有效，关闭浏览器后重新上锁 */
export function isOwnerGateUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  return window.sessionStorage.getItem(UNLOCK_KEY) === '1';
}

export function unlockOwnerGate(): void {
  if (typeof window !== 'undefined') window.sessionStorage.setItem(UNLOCK_KEY, '1');
}

export function lockOwnerGate(): void {
  if (typeof window !== 'undefined') window.sessionStorage.removeItem(UNLOCK_KEY);
}
