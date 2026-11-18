/**
 * 图片导入压缩：选择/拖入的图片超过 1MB 时自动降到 1MB 以内，
 * 减轻画布渲染、草稿保存和图片转换的压力。
 */

export const MAX_IMAGE_BYTES = 1024 * 1024;

/** dataURL 对应的二进制字节数（去掉 base64 padding 后按 3/4 换算） */
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return 0;
  const base64 = dataUrl.slice(comma + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length - padding) * 0.75);
}

function compress(src: string, img: HTMLImageElement): string {
  // 先限制最长边，避免超大图占用过多内存
  const maxEdge = 2048;
  let scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  for (let i = 0; i < 14; i++) {
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return src;
    ctx.drawImage(img, 0, 0, w, h);
    const quality = Math.max(0.45, 0.86 - i * 0.04);
    // webp 保留透明且压缩率高；不支持时退回 jpeg
    let out = canvas.toDataURL('image/webp', quality);
    if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', quality);
    if (dataUrlBytes(out) <= MAX_IMAGE_BYTES) return out;
    scale *= 0.82;
  }
  return src;
}

export type ReadImageResult = {
  src: string;
  originalBytes: number;
  compressedBytes: number;
};

/** 读取图片文件，必要时压缩到 1MB 以内 */
export function readImageFile(
  file: File,
  cb: (result: ReadImageResult) => void,
  onError?: () => void,
): void {
  const reader = new FileReader();
  reader.onerror = () => onError?.();
  reader.onload = () => {
    const src = String(reader.result);
    const originalBytes = dataUrlBytes(src);
    if (originalBytes <= MAX_IMAGE_BYTES) {
      cb({ src, originalBytes, compressedBytes: originalBytes });
      return;
    }
    const img = new Image();
    img.onload = () => {
      const out = compress(src, img);
      cb({ src: out, originalBytes, compressedBytes: dataUrlBytes(out) });
    };
    img.onerror = () => cb({ src, originalBytes, compressedBytes: originalBytes });
    img.src = src;
  };
  reader.readAsDataURL(file);
}
