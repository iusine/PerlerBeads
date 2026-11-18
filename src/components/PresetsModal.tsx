'use client';

import { Modal } from './Modal';
import { PatternCanvas } from './PatternCanvas';
import { PATTERNS, THEMES } from '@/data/patterns';
import { useStudio } from '@/stores/studio-store';
import { toast } from '@/lib/toast';

export function PresetsModal({ onClose }: { onClose: () => void }) {
  const loadPreset = useStudio((s) => s.loadPreset);

  return (
    <Modal title="从图库载入图案" onClose={onClose}>
      {THEMES.map((theme) => {
        const items = PATTERNS.filter((p) => p.theme === theme.id);
        if (!items.length) return null;
        return (
          <div className="preset-group" key={theme.id}>
            <h4>{theme.name}</h4>
            <div className="preset-grid">
              {items.map((p) => (
                <button
                  className="preset-item"
                  key={p.id}
                  onClick={() => {
                    loadPreset(p.id);
                    onClose();
                    toast(`已载入「${p.title}」`);
                  }}
                >
                  <PatternCanvas pattern={p} cell={6} />
                  <span>{p.title}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </Modal>
  );
}
