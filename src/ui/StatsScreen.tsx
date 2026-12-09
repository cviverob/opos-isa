import { computeStats } from '../domain';
import type { StudySession } from '../study/session';

export function StatsScreen({ session }: { session: StudySession }) {
  const s = computeStats(session.questions.map((q) => q.id), session.state.progress);
  const { streaks } = session.state;
  const items: [string, string, string][] = [
    ['seen', 'Vistas', `${s.seen} / ${s.total}`],
    ['mastered', 'Dominadas', String(s.mastered)],
    ['pending', 'Pendientes', String(s.pending)],
    ['streak', 'Racha actual', String(streaks.current)],
    ['best', 'Mejor racha', String(streaks.best)],
    ['accuracy', '% de aciertos', s.accuracyPct === null ? '—' : `${s.accuracyPct} %`],
    ['cycle', 'Ciclo', String(session.cycle)],
  ];
  return (
    <div class="panel">
      <header class="panel-header"><h1>Estadísticas</h1></header>
      <main class="panel-content" data-testid="content">
        <ul class="stats-grid" role="list">
          {items.map(([key, label, value]) => (
            <li class="stat" key={key} data-testid={`stat-${key}`}>
              <span class="stat-value" data-testid={`stat-${key}-value`}>{value}</span>
              <span class="stat-label">{label}</span>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
