import { useEffect, useState } from 'react';
import type { ActivityItem, ActivityModule, ActivityStore } from '../core/activity';
import { MODULE_GUIDES } from '../data/moduleGuides';
import { getTomorrowDateKey, loadShowTomorrow, saveShowTomorrow } from '../core/share';
import { setPendingItemId } from '../core/pendingItem';
import { soundFeedback } from '../core/sound';

interface ShareWithFriendsProps {
  modules: ActivityModule[];
  store: ActivityStore;
  todayNewsTitle: string;
  exploreTitle: string;
  onSelectModule: (moduleId: string) => void;
}

/**
 * 전파 축 저비용 항목: 가르치기 카드, 만든 문제 바로 열기,
 * "내일 친구에게 보여줄 것 하나" 고르기.
 */
export function ShareWithFriends({
  modules,
  store,
  todayNewsTitle,
  exploreTitle,
  onSelectModule
}: ShareWithFriendsProps) {
  const [customItems, setCustomItems] = useState<ActivityItem[]>([]);
  const [teachModuleId, setTeachModuleId] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(() => {
    const saved = loadShowTomorrow();
    return saved && saved.dateKey >= getTomorrowDateKey(new Date(Date.now() - 86400000))
      ? saved.text
      : null;
  });

  useEffect(() => {
    let alive = true;
    store
      .getCustomItems()
      .then((items) => {
        if (alive) setCustomItems(items);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [store]);

  const teachGuide = teachModuleId ? MODULE_GUIDES[teachModuleId] : null;
  const pickCandidates = [
    `오늘의 신문: ${todayNewsTitle}`,
    `오늘의 탐구: ${exploreTitle}`,
    ...customItems.slice(0, 3).map((item) => `내가 만든 문제: ${item.title}`)
  ];

  return (
    <section className="subject-section" aria-label="친구에게 보여주기">
      <div className="section-head-row">
        <h3 className="subject-heading">친구에게 보여주기</h3>
        <span className="weekly-map-caption">배운 것을 친구에게 가르쳐 보세요</span>
      </div>

      <h4 className="free-play-subhead">가르치기 카드</h4>
      <div className="choice-grid">
        {modules
          .filter((mod) => MODULE_GUIDES[mod.id])
          .map((mod) => (
            <button
              key={mod.id}
              type="button"
              className="choice-chip touch-target"
              onClick={() => {
                soundFeedback.playTap();
                setTeachModuleId(mod.id);
              }}
            >
              {mod.title}
            </button>
          ))}
      </div>

      {teachGuide && (
        <article className="teach-card" aria-label={`${teachGuide.title} 가르치기 카드`}>
          <div className="course-step-top">
            <span className="course-step-num">{teachGuide.title} 가르치기 카드</span>
            <button
              type="button"
              className="course-swap-btn touch-target"
              onClick={() => setTeachModuleId(null)}
            >
              닫기
            </button>
          </div>
          <p className="teach-card-goal">{teachGuide.goal}</p>
          <ol className="teach-card-steps">
            {teachGuide.demoSteps.map((step) => (
              <li key={step.label}>
                <span aria-hidden="true">{step.icon}</span> {step.label}
              </li>
            ))}
          </ol>
          <p className="teach-card-win">{teachGuide.winCondition}</p>
        </article>
      )}

      <h4 className="free-play-subhead">내가 만든 문제</h4>
      {customItems.length === 0 ? (
        <p className="weekly-map-caption">
          아직 만든 문제가 없어요. 양팔저울·물통·지레에서 “친구에게 낼 문제 만들기”로 만들어 보세요.
        </p>
      ) : (
        <div className="choice-grid">
          {customItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="choice-chip touch-target"
              onClick={() => {
                soundFeedback.playTap();
                setPendingItemId(item.id);
                onSelectModule(item.module_id);
              }}
            >
              {item.title}
            </button>
          ))}
        </div>
      )}

      <h4 className="free-play-subhead">내일 친구에게 보여줄 것 하나</h4>
      <div className="choice-grid">
        {pickCandidates.map((candidate) => (
          <button
            key={candidate}
            type="button"
            className={`choice-chip touch-target ${picked === candidate ? 'is-selected' : ''}`}
            onClick={() => {
              soundFeedback.playTap();
              saveShowTomorrow(candidate);
              setPicked(candidate);
            }}
          >
            {candidate}
          </button>
        ))}
      </div>
      {picked && <p className="weekly-map-caption">내일 첫 화면에 “{picked}”가 떠요.</p>}
    </section>
  );
}
