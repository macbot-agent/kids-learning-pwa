import { useMemo } from 'react';
import {
  SUBJECT_LABELS,
  type ActivityModule,
  type ActivityStore,
  type Subject
} from '../core/activity';
import { soundFeedback } from '../core/sound';
import { ParentExportButton } from '../components/ParentExportButton';
import { TopBar } from '../components/TopBar';

interface LobbyProps {
  modules: ActivityModule[];
  childLabel: string;
  store: ActivityStore;
  onSelectModule: (moduleId: string) => void;
}

function ModuleIcon({ moduleId, color }: { moduleId: string; color: string }) {
  if (moduleId === 'balance-scale') {
    return (
      <div className="module-card-icon" style={{ background: `${color}1A`, color }}>
        <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
          <rect x="22" y="14" width="4" height="22" rx="2" fill="currentColor" />
          <rect x="14" y="34" width="20" height="4" rx="2" fill="currentColor" />
          <rect x="7" y="14" width="34" height="3.5" rx="1.75" fill="currentColor" transform="rotate(-7 24 16)" />
          <path d="M8 25 Q13 30 18 25 Z" fill="#E9C46A" />
          <path d="M30 21 Q35 26 40 21 Z" fill="#2A9D8F" />
        </svg>
      </div>
    );
  }

  return (
    <div className="module-card-icon" style={{ background: `${color}1A`, color }}>
      <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
        <circle cx="13" cy="24" r="6" fill="#1E293B" />
        <circle cx="24" cy="24" r="6" fill="#1E293B" />
        <circle cx="35" cy="24" r="6" fill="#2A9D8F" />
        <rect
          x="5"
          y="15"
          width="38"
          height="18"
          rx="9"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      </svg>
    </div>
  );
}

export function Lobby({ modules, childLabel, store, onSelectModule }: LobbyProps) {
  const groupedBySubject = useMemo(() => {
    const map = new Map<Subject, ActivityModule[]>();
    for (const mod of modules) {
      const list = map.get(mod.subject) ?? [];
      list.push(mod);
      map.set(mod.subject, list);
    }
    return Array.from(map.entries());
  }, [modules]);

  return (
    <div className="app-shell">
      <TopBar title="생각 놀이터" subtitle="손으로 움직이며 찾는 사고력 활동" />

      <main className="lobby-main">
        <section className="lobby-hero">
          <div>
            <h2>{childLabel}님, 오늘은 어떤 생각을 굴려볼까요?</h2>
            <p>서두르지 않아도 괜찮아요. 천천히 만져보고 실험하면서 규칙을 찾아보세요.</p>
          </div>
          <span className="lobby-badge">가로 화면 · 터치 활동</span>
        </section>

        {groupedBySubject.map(([subject, subjectModules]) => (
          <section key={subject} className="subject-section">
            <h3 className="subject-heading">{SUBJECT_LABELS[subject]}</h3>
            <div className="module-grid">
              {subjectModules.map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  className="module-card touch-target"
                  style={{ borderColor: `${mod.accentColor}33` }}
                  onClick={() => {
                    soundFeedback.playTap();
                    onSelectModule(mod.id);
                  }}
                >
                  <div>
                    <div className="module-card-top">
                      <ModuleIcon moduleId={mod.id} color={mod.accentColor} />
                      <span className="module-card-pill">{mod.badgeText}</span>
                    </div>
                    <h3>{mod.title}</h3>
                    <p>{mod.subtitle}</p>
                  </div>
                  <div className="module-card-footer" style={{ color: mod.accentColor }}>
                    <span>활동 시작하기</span>
                    <span aria-hidden="true">→</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))}

        {/* 로비 구석 눈에 띄지 않는 부모용 3초 롱프레스 JSON 내보내기 */}
        <ParentExportButton store={store} childLabel={childLabel} />
      </main>
    </div>
  );
}
