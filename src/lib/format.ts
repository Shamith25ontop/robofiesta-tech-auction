export function formatDC(amount: number | null | undefined): string {
  const n = typeof amount === 'number' && Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${n.toLocaleString('en-IN')} DC`;
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00';
  const totalSec = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PHASE_LABELS: Record<string, string> = {
  pre_event: 'Pre-Event',
  auction: 'Round 2 · Live Auction',
  build: 'Round 3 · Project Build',
  presentation: 'Round 4 · Presentations',
  results: 'Final Results',
};
