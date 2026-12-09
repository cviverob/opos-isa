export type Tab = 'study' | 'stats' | 'settings';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'study', label: 'Estudio', icon: '📖' },
  { id: 'stats', label: 'Estadísticas', icon: '📊' },
  { id: 'settings', label: 'Ajustes', icon: '⚙️' },
];

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav class="tab-bar" data-testid="tabbar" aria-label="Navegación principal">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          class={`tab${tab === t.id ? ' active' : ''}`}
          data-testid={`tab-${t.id}`}
          aria-current={tab === t.id ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          <span class="tab-icon" aria-hidden="true">{t.icon}</span>
          <span class="tab-label">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
