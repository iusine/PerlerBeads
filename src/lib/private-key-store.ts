/** 当前会话内存里的私钥（不上传、不落盘）。 */

let currentPrivateKey: string | null = null;

export function getPrivateKey(): string | null {
  return currentPrivateKey;
}

export function setPrivateKeyValue(key: string | null): void {
  currentPrivateKey = key;
}
