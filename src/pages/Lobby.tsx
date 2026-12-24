import { useMemo } from 'react';
import {
  SUBJECT_LABELS,
  type ActivityModule,
  type ActivityStore,
  type ModuleIconKey,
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

function ModuleIcon({ icon, color }: { icon: ModuleIconKey; color: string }) {
  const renderSvg = () => {
    switch (icon) {
      case 'balance-scale':
        return (
          <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
            <rect x="22" y="14" width="4" height="22" rx="2" fill="currentColor" />
            <rect x="14" y="34" width="20" height="4" rx="2" fill="currentColor" />
            <rect
              x="7"
              y="14"
              width="34"
              height="3.5"
              rx="1.75"
              fill="currentColor"
              transform="rotate(-7 24 16)"
            />
            <path d="M8 25 Q13 30 18 25 Z" fill="#E9C46A" />
            <path d="M30 21 Q35 26 40 21 Z" fill="#2A9D8F" />
          </svg>
        );
      case 'nim-stones':
        return (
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
        );
      case 'water-jug':
        return (
          <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
            <rect x="9" y="14" width="13" height="24" rx="4" fill="none" stroke="currentColor" strokeWidth="3" />
            <rect x="11" y="24" width="9" height="12" rx="2" fill="#4EA8DE" />
            <rect x="26" y="10" width="14" height="28" rx="4" fill="none" stroke="currentColor" strokeWidth="3" />
            <rect x="28" y="18" width="10" height="18" rx="2" fill="#2A9D8F" />
          </svg>
        );
      case 'lever-balance':
        return (
          <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
            <polygon points="24,24 17,37 31,37" fill="currentColor" />
            <rect x="6" y="20" width="36" height="4" rx="2" fill="#1E293B" />
            <rect x="10" y="11" width="8" height="9" rx="2" fill="#E76F51" />
            <rect x="31" y="13" width="7" height="7" rx="2" fill="#E9C46A" />
          </svg>
        );
      case 'thought-dilemma':
        return (
          <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
            <rect x="7" y="12" width="15" height="14" rx="4" fill="#E9C46A" />
            <rect x="26" y="18" width="15" height="14" rx="4" fill="#2A9D8F" />
            <path d="M14 34 Q24 28 34 34" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            <circle cx="24" cy="34" r="3" fill="currentColor" />
          </svg>
        );
      case 'knights-tour':
        return (
          <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
            <rect x="7" y="7" width="11" height="11" rx="2" fill="#E2E8F0" />
            <rect x="18" y="7" width="11" height="11" rx="2" fill="currentColor" opacity="0.25" />
            <rect x="29" y="7" width="11" height="11" rx="2" fill="#E2E8F0" />
            <rect x="7" y="18" width="11" height="11" rx="2" fill="currentColor" opacity="0.25" />
            <rect x="18" y="18" width="11" height="11" rx="2" fill="#E2E8F0" />
            <rect x="29" y="18" width="11" height="11" rx="2" fill="currentColor" opacity="0.25" />
            <rect x="7" y="29" width="11" height="11" rx="2" fill="#E2E8F0" />
            <rect x="18" y="29" width="11" height="11" rx="2" fill="currentColor" opacity="0.25" />
            <rect x="29" y="29" width="11" height="11" rx="2" fill="#E2E8F0" />
            <path
              d="M12.5 34.5 L12.5 12.5 L23.5 12.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="23.5" cy="12.5" r="4" fill="currentColor" />
          </svg>
        );
      case 'market-limits':
        return (
          <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
            <rect x="6" y="13" width="11" height="22" rx="3" fill="#2A9D8F" opacity="0.28" stroke="#2A9D8F" strokeWidth="2.4" />
            <rect x="18.5" y="13" width="11" height="22" rx="3" fill="#E9A825" opacity="0.28" stroke="#D97706" strokeWidth="2.4" />
            <rect x="31" y="13" width="11" height="22" rx="3" fill="#E76F51" opacity="0.28" stroke="#E76F51" strokeWidth="2.4" />
            <circle cx="24" cy="24" r="5" fill="currentColor" />
          </svg>
        );
      case 'card-probability':
        return (
          <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
            <rect x="9" y="10" width="18" height="25" rx="3.5" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.6" transform="rotate(-8 18 22)" />
            <rect x="20" y="12" width="18" height="25" rx="3.5" fill="#FFFFFF" stroke="#E11D48" strokeWidth="2.6" transform="rotate(7 29 24)" />
            <text x="29" y="29" textAnchor="middle" fontSize="13" fontWeight="900" fill="#E11D48">♥</text>
          </svg>
        );
    }
  };

  return (
    <div className="module-card-icon" style={{ background: `${color}1A`, color }}>
      {renderSvg()}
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
                      <ModuleIcon icon={mod.icon} color={mod.accentColor} />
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
