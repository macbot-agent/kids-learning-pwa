import { useMemo, useState } from 'react';
import {
  SUBJECT_LABELS,
  type ActivityModule,
  type ActivityStore,
  type ModuleIconKey,
  type Subject
} from '../core/activity';
import {
  countCompletedSteps,
  getCurrentWeekDays,
  getOrCreateTodayProgress,
  type CourseStepKey,
  type CourseStorageData
} from '../core/course';
import { soundFeedback } from '../core/sound';
import { getTodayPilotArticle } from '../components/DailyNewsModal';
import { ParentExportButton } from '../components/ParentExportButton';
import { ShareWithFriends } from '../components/ShareWithFriends';
import { getShowToday } from '../core/share';
import { TopBar } from '../components/TopBar';

interface LobbyProps {
  modules: ActivityModule[];
  childLabel: string;
  store: ActivityStore;
  courseData: CourseStorageData;
  onSelectModule: (moduleId: string) => void;
  onStartCourseStep: (step: CourseStepKey, moduleId?: string) => void;
  onChangeTodayExplore: (moduleId: string) => void;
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
      case 'prime-cipher':
        return (
          <svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
            <rect x="8" y="10" width="32" height="20" rx="5" fill="#EDE9FE" stroke="currentColor" strokeWidth="2.6" />
            <text x="24" y="25" textAnchor="middle" fontSize="13" fontWeight="900" fill="currentColor">60</text>
            <circle cx="15" cy="38" r="5" fill="#2A9D8F" />
            <circle cx="24" cy="38" r="5" fill="#E9C46A" />
            <circle cx="33" cy="38" r="5" fill="#E76F51" />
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

const WITH_DAD_ITEMS = [
  {
    moduleId: 'nim-stones',
    tag: '2인 교대 대결',
    title: '바둑돌 님 게임 대결',
    desc: '아빠와 번갈아 돌을 가져가며 마지막 돌을 노려봐요.'
  },
  {
    moduleId: 'card-probability',
    tag: '카드 확률 실험',
    title: '포커 족보 확률 맞히기',
    desc: '어떤 족보가 더 자주 나올지 내기하고 1,000번 뽑아 확인해요.'
  },
  {
    moduleId: 'balance-scale',
    tag: '문제 내기',
    title: '가짜 동전 출제해서 내기',
    desc: '직접 가짜 동전을 숨겨서 아빠가 맞히는지 시험해 봐요.'
  }
] as const;

export function Lobby({
  modules,
  childLabel,
  store,
  courseData,
  onSelectModule,
  onStartCourseStep,
  onChangeTodayExplore
}: LobbyProps) {
  const [swapPickerOpen, setSwapPickerOpen] = useState(false);

  const todayProgress = useMemo(() => getOrCreateTodayProgress(courseData), [courseData]);
  const todayCompletedCount = countCompletedSteps(todayProgress);
  const weekDays = useMemo(() => getCurrentWeekDays(courseData), [courseData]);
  const todayNews = useMemo(() => getTodayPilotArticle(), []);

  const moduleMap = useMemo(() => {
    const map = new Map<string, ActivityModule>();
    for (const m of modules) map.set(m.id, m);
    return map;
  }, [modules]);

  const exploreModule =
    moduleMap.get(todayProgress.exploreModuleId ?? 'knights-tour') ?? modules[0];

  const groupedBySubject = useMemo(() => {
    const map = new Map<Subject, ActivityModule[]>();
    for (const mod of modules) {
      const list = map.get(mod.subject) ?? [];
      list.push(mod);
      map.set(mod.subject, list);
    }
    return Array.from(map.entries());
  }, [modules]);

  const resume = courseData.resume;

  return (
    <div className="app-shell">
      <TopBar title="생각 놀이터" subtitle="원하는 것부터 골라서 시작해요" />

      <main className="lobby-main">
        {/* 이어하기 배너 (하다 만 코스 단계가 있을 때 맨 위에 표시) */}
        {resume && (
          <section className="resume-banner" aria-label="이어하기">
            <div>
              <span className="pill pill-coral">이어하기</span>
              <strong>{resume.title}</strong>
              <span className="resume-sub">하던 곳부터 바로 이어서 해볼까요?</span>
            </div>
            <button
              type="button"
              className="btn-primary touch-target"
              onClick={() => {
                soundFeedback.playTap();
                onStartCourseStep(resume.step, resume.moduleId);
              }}
            >
              이어서 하기 →
            </button>
          </section>
        )}

        {getShowToday() && (
          <p className="share-today-banner">
            오늘 친구에게 보여주기로 한 것: <strong>{getShowToday()?.text}</strong>
          </p>
        )}

        {/* 1. 오늘의 코스 (첫 화면 상단, 가장 크게) */}
        <section className="course-hero" aria-label="오늘의 코스">
          <div className="course-hero-header">
            <div>
              <h2>{childLabel}님의 오늘의 코스</h2>
              <p>
                {todayCompletedCount === 3
                  ? '오늘 발자국을 모두 채웠어요! 자유 놀이나 아빠와 함께도 해볼까요?'
                  : `오늘의 발자국 ${todayCompletedCount} / 3 · 원하는 것부터 눌러도 돼요.`}
              </p>
            </div>
            <div className="course-footprints" aria-label={`오늘 완료 ${todayCompletedCount}단계`}>
              {[todayProgress.newsDone, todayProgress.curriculumDone, todayProgress.exploreDone].map(
                (done, idx) => (
                  <span
                    key={idx}
                    className={`footprint-pill ${done ? 'is-done' : ''}`}
                  >
                    {done ? '👣 완료' : idx === 0 ? '신문' : idx === 1 ? '교과' : '탐구'}
                  </span>
                )
              )}
            </div>
          </div>

          <div className="course-steps-grid">
            {/* 1단계: 오늘의 신문 */}
            <article className={`course-step-card ${todayProgress.newsDone ? 'is-done' : ''}`}>
              <div className="course-step-top">
                <span className="course-step-num">오늘의 신문</span>
                <span className={`course-done-badge ${todayProgress.newsDone ? 'is-done' : ''}`}>
                  {todayProgress.newsDone ? '👣 완료' : '인포그래픽 1장'}
                </span>
              </div>
              <h3>{todayNews.title}</h3>
              <p>그림과 핵심 숫자 3개를 보고 궁금한 것 1개를 남겨요.</p>
              <button
                type="button"
                className={`${todayProgress.newsDone ? 'btn-secondary' : 'btn-teal'} touch-target course-step-btn`}
                onClick={() => {
                  soundFeedback.playTap();
                  onStartCourseStep('news');
                }}
              >
                {todayProgress.newsDone ? '다시 보기' : '신문 카드 열기 →'}
              </button>
            </article>


            {/* 교과 루틴: 합성수 암호 */}
            <article className={`course-step-card ${todayProgress.curriculumDone ? 'is-done' : ''}`}>
              <div className="course-step-top">
                <span className="course-step-num">교과 루틴</span>
                <span className={`course-done-badge ${todayProgress.curriculumDone ? 'is-done' : ''}`}>
                  {todayProgress.curriculumDone ? '👣 완료' : '합성수 암호'}
                </span>
              </div>
              <h3>합성수 암호</h3>
              <p>큰 숫자를 소수 블록으로 쪼개고 친구 암호를 만들어요.</p>
              <button
                type="button"
                className={`${todayProgress.curriculumDone ? 'btn-secondary' : 'btn-primary'} touch-target course-step-btn`}
                onClick={() => {
                  soundFeedback.playTap();
                  onStartCourseStep('curriculum', 'prime-cipher');
                }}
              >
                {todayProgress.curriculumDone ? '한 번 더 하기' : '암호 풀기 →'}
              </button>
            </article>

            {/* 탐구 활동 (1탭 교체 가능) */}
            <article className={`course-step-card ${todayProgress.exploreDone ? 'is-done' : ''}`}>
              <div className="course-step-top">
                <span className="course-step-num">오늘의 탐구</span>
                <button
                  type="button"
                  className="course-swap-btn touch-target"
                  onClick={() => {
                    soundFeedback.playTap();
                    setSwapPickerOpen((prev) => !prev);
                  }}
                >
                  {swapPickerOpen ? '닫기' : '다른 탐구로 바꾸기'}
                </button>
              </div>
              <h3>{exploreModule.title}</h3>
              <p>{exploreModule.subtitle}</p>
              <button
                type="button"
                className={`${todayProgress.exploreDone ? 'btn-secondary' : 'btn-primary'} touch-target course-step-btn`}
                onClick={() => {
                  soundFeedback.playTap();
                  onStartCourseStep('explore', exploreModule.id);
                }}
              >
                {todayProgress.exploreDone ? '👣 완료 · 다시 하기' : '탐구 시작하기 →'}
              </button>
            </article>
          </div>

          {swapPickerOpen && (
            <div className="course-swap-drawer" aria-label="오늘의 탐구 모듈 바꾸기">
              <span className="course-swap-title">오늘 하고 싶은 탐구를 골라보세요</span>
              <div className="choice-grid">
                {modules.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    className={`choice-chip touch-target ${
                      mod.id === exploreModule.id ? 'is-selected' : ''
                    }`}
                    onClick={() => {
                      soundFeedback.playTap();
                      onChangeTodayExplore(mod.id);
                      setSwapPickerOpen(false);
                    }}
                  >
                    {mod.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 2. 주간 지도 (점수·연속 출석 압박 없이 걸어온 길만 표시) */}
        <section className="weekly-map-section" aria-label="주간 지도">
          <div className="section-head-row">
            <h3 className="subject-heading">이번 주 걸어온 길</h3>
            <span className="weekly-map-caption">매일 조금씩 발자국을 남겨요</span>
          </div>
          <div className="weekly-map-track">
            {weekDays.map((day) => (
              <div
                key={day.dateKey}
                className={`week-node ${day.isToday ? 'is-today' : ''} ${
                  day.isAllDone ? 'is-complete' : day.completedCount > 0 ? 'is-partial' : ''
                }`}
              >
                <span className="week-node-day">{day.weekdayLabel}</span>
                <div className="week-node-circle" aria-label={`${day.weekdayLabel}요일 ${day.completedCount}단계 완료`}>
                  {day.isAllDone ? '👣' : day.dayOfMonth}
                </div>
                <div className="week-node-dots" aria-hidden="true">
                  {[0, 1, 2].map((dotIdx) => (
                    <span
                      key={dotIdx}
                      className={`week-dot ${day.completedCount > dotIdx ? 'is-filled' : ''}`}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 친구에게 보여주기 (전파 축) */}
        <ShareWithFriends
          modules={modules}
          store={store}
          todayNewsTitle={todayNews.title}
          exploreTitle={exploreModule.title}
          onSelectModule={onSelectModule}
        />

        {/* 3. 아빠와 함께 */}
        <section className="subject-section" aria-label="아빠와 함께">
          <div className="section-head-row">
            <h3 className="subject-heading">아빠와 함께</h3>
            <span className="weekly-map-caption">같이 대결하고, 직접 문제를 내보세요</span>
          </div>
          <div className="dad-grid">
            {WITH_DAD_ITEMS.map((item) => (
              <button
                key={item.moduleId}
                type="button"
                className="dad-card touch-target"
                onClick={() => {
                  soundFeedback.playTap();
                  onSelectModule(item.moduleId);
                }}
              >
                <span className="pill pill-amber">{item.tag}</span>
                <h4>{item.title}</h4>
                <p>{item.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* 4. 자유 놀이 (기존 8개 모듈 전체, 잠금 없음) */}
        <section className="subject-section" aria-label="자유 놀이">
          <div className="section-head-row">
            <h3 className="subject-heading">자유 놀이 · 전체 활동</h3>
            <span className="weekly-map-caption">코스 밖에서도 마음대로 골라 놀 수 있어요</span>
          </div>
          {groupedBySubject.map(([subject, subjectModules]) => (
            <div key={subject} className="free-play-group">
              <h4 className="free-play-subhead">{SUBJECT_LABELS[subject]}</h4>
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
            </div>
          ))}
        </section>

        {/* 로비 구석 눈에 띄지 않는 부모용 3초 롱프레스 JSON 내보내기 */}
        <ParentExportButton store={store} childLabel={childLabel} />
      </main>
    </div>
  );
}
