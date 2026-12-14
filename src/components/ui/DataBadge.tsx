import { Radio, Sparkles } from 'lucide-react';
import type { DataSource } from '../../types/twin';

export function DataBadge({ source, compact = false }: { source: DataSource; compact?: boolean }) {
  const isReal = source === 'real';
  const Icon = isReal ? Radio : Sparkles;
  return (
    <span className={`data-badge ${isReal ? 'data-badge--real' : 'data-badge--simulated'}${compact ? ' data-badge--compact' : ''}`}>
      <Icon size={11} strokeWidth={2.2} aria-hidden="true" />
      {isReal ? 'REAL · API' : 'SIMULADO'}
    </span>
  );
}
