export type BeadPattern = {
  w: number;
  h: number;
  pal: string[];
  rows: string[];
  /** 可选：每颗豆子的形状，o = 圆豆，s = 方豆，. = 空格；旧数据默认全部圆豆。 */
  shapeRows?: string[];
};

export type Bead = BeadPattern & {
  id: string;
  title: string;
  author: string;
  createdAt: string;
};

export type CommunityDoc = {
  v: number;
  publicKey: string;
  updatedAt: string;
  beads: Bead[];
  hidden: string[];
  deleted: string[];
};

export type CommunityResponse = {
  doc: CommunityDoc;
  mode: 'github' | 'local';
  configured: boolean;
  sha: string | null;
  message?: string;
};

export function emptyDoc(): CommunityDoc {
  return {
    v: 1,
    publicKey: '',
    updatedAt: new Date().toISOString(),
    beads: [],
    hidden: [],
    deleted: [],
  };
}

export function seedDoc(): CommunityDoc {
  // 服务端种子数据由 API 生成，客户端只消费接口结果。
  return emptyDoc();
}
