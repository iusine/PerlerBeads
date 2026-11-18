'use client';

import { useEffect, useRef } from 'react';
import { drawPatternCanvas, type BeadShape } from '@/lib/bead-canvas';
import type { BeadPattern } from '@/lib/community-types';

type Props = {
  pattern: BeadPattern;
  cell?: number;
  shape?: BeadShape;
  className?: string;
};

export function PatternCanvas({ pattern, cell = 8, shape = 'round', className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (ref.current) drawPatternCanvas(ref.current, pattern, cell, shape);
  }, [pattern, cell, shape]);

  return <canvas ref={ref} className={className} aria-label="拼豆图案预览" />;
}
