import { Suspense, useCallback, useMemo, useState } from 'react';
import { DEFAULT_CHILD_LABEL, type ActivityResult, type ActivityStore } from './core/activity';
import { ActivityGuideContext } from './core/activityGuideContext';
import {
  getLocalDateKey,
  loadCourseData,
  loadIntroSeenMap,
  markCourseStepDone,
  markIntroSeen,
  saveCourseResume,
  setTodayExploreModule,
  type CourseStepKey
} from './core/course';
import { createResultId, localActivityStore } from './core/localStore';
import { soundFeedback } from './core/sound';
import { MODULE_GUIDES } from './data/moduleGuides';
import { ACTIVITY_MODULES } from './modules/registry';
import { DailyNewsModal } from './components/DailyNewsModal';
import { GoalCardOverlay } from './components/GoalCardOverlay';
import { OrientationOverlay } from './components/OrientationOverlay';
import { Lobby } from './pages/Lobby';

export function App() {
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [activeCourseStep, setActiveCourseStep] = useState<CourseStepKey | null>(null);
  const [isNewsOpen, setIsNewsOpen] = useState(false);

  const [courseData, setCourseData] = useState(() => loadCourseData());
  const [introSeenMap, setIntroSeenMap] = useState(() => loadIntroSeenMap());
  const [showGoalCard, setShowGoalCard] = useState(false);

  const activeModule = useMemo(
    () => ACTIVITY_MODULES.find((m) => m.id === activeModuleId) ?? null,
    [activeModuleId]
  );

  const activeGuide = activeModuleId ? MODULE_GUIDES[activeModuleId] ?? null : null;

  const handleOpenModule = useCallback(
    (moduleId: string, courseStep: CourseStepKey | null = null) => {
      const mod = ACTIVITY_MODULES.find((m) => m.id === moduleId);
      setActiveModuleId(moduleId);
      setActiveCourseStep(courseStep);

      if (courseStep && mod) {
        const nextCourse = saveCourseResume({
          dateKey: getLocalDateKey(),
          step: courseStep,
          moduleId: mod.id,
          title: mod.title,
          updatedAt: new Date().toISOString()
        });
        setCourseData(nextCourse);
      }

      if (!introSeenMap[moduleId]) {
        setShowGoalCard(true);
      } else {
        setShowGoalCard(false);
      }
    },
    [introSeenMap]
  );

  const handleOpenNews = useCallback(() => {
    const nextCourse = saveCourseResume({
      dateKey: getLocalDateKey(),
      step: 'news',
      moduleId: 'daily-news',
      title: '오늘의 신문',
      updatedAt: new Date().toISOString()
    });
    setCourseData(nextCourse);
    setIsNewsOpen(true);
  }, []);

  const handleCompleteNews = useCallback(() => {
    const nextCourse = markCourseStepDone('news');
    setCourseData(nextCourse);
    setIsNewsOpen(false);
  }, []);

  const handleChangeTodayExplore = useCallback((moduleId: string) => {
    const nextCourse = setTodayExploreModule(moduleId);
    setCourseData(nextCourse);
  }, []);

  // 수동 코스 완료 시에도 활동 로그(outcome_type: 'explored')를 함께 남겨 기록 정합성 유지
  const handleCompleteCurrentCourseStep = useCallback(() => {
    if (!activeCourseStep || !activeModule) return;
    soundFeedback.playSuccess();
    void localActivityStore.saveResult({
      id: createResultId('course'),
      child_label: DEFAULT_CHILD_LABEL,
      module_id: activeModule.id,
      subject: activeModule.subject,
      interaction_type: activeModule.interactionType,
      outcome_type: 'explored',
      attempts: 1,
      duration_sec: 0,
      max_hint_level: 0,
      detail_json: {
        completed_via: 'course_manual_check',
        course_step: activeCourseStep
      },
      finished_at: new Date().toISOString()
    });
    const nextCourse = markCourseStepDone(activeCourseStep);
    setCourseData(nextCourse);
    setActiveCourseStep(null);
  }, [activeCourseStep, activeModule]);

  const handleExitModule = useCallback(() => {
    setActiveModuleId(null);
    setActiveCourseStep(null);
    setShowGoalCard(false);
  }, []);

  // 코스에서 진입한 모듈이 결과를 저장하면 오늘의 코스 단계를 자동 완료 처리
  const courseAwareStore: ActivityStore = useMemo(() => {
    if (!activeCourseStep) return localActivityStore;
    return {
      saveResult: async (result: ActivityResult) => {
        await localActivityStore.saveResult(result);
        const nextCourse = markCourseStepDone(activeCourseStep);
        setCourseData(nextCourse);
        setActiveCourseStep(null);
      },
      updateResult: (id, patch) => localActivityStore.updateResult(id, patch),
      getResults: (moduleId) => localActivityStore.getResults(moduleId),
      saveCustomItem: (item) => localActivityStore.saveCustomItem(item),
      getCustomItems: (moduleId) => localActivityStore.getCustomItems(moduleId),
      deleteCustomItem: (itemId) => localActivityStore.deleteCustomItem(itemId),
      exportAll: (label) => localActivityStore.exportAll(label)
    };
  }, [activeCourseStep]);

  const guideContextValue = useMemo(
    () => ({
      moduleId: activeModuleId,
      guide: activeGuide,
      activeCourseStep,
      onOpenGoalCard: () => setShowGoalCard(true),
      onCompleteCourseStep: handleCompleteCurrentCourseStep
    }),
    [activeModuleId, activeGuide, activeCourseStep, handleCompleteCurrentCourseStep]
  );

  const ActiveComponent = activeModule?.component ?? null;

  return (
    <ActivityGuideContext.Provider value={guideContextValue}>
      <OrientationOverlay />

      {ActiveComponent && activeModule ? (
        <div className="activity-frame">
          <div className="activity-frame-body">
            <Suspense
              fallback={
                <div className="app-shell">
                  <div className="loading-screen">활동 보드를 준비하고 있어요...</div>
                </div>
              }
            >
              <ActiveComponent
                store={courseAwareStore}
                childLabel={DEFAULT_CHILD_LABEL}
                onExit={handleExitModule}
              />
            </Suspense>
          </div>

          {showGoalCard && activeGuide && (
            <GoalCardOverlay
              guide={activeGuide}
              isFirstVisit={!introSeenMap[activeModule.id]}
              onStart={() => {
                const nextSeen = markIntroSeen(activeModule.id);
                setIntroSeenMap(nextSeen);
                setShowGoalCard(false);
              }}
            />
          )}
        </div>
      ) : (
        <>
          <Lobby
            modules={ACTIVITY_MODULES}
            childLabel={DEFAULT_CHILD_LABEL}
            store={localActivityStore}
            courseData={courseData}
            onSelectModule={(moduleId) => handleOpenModule(moduleId, null)}
            onStartCourseStep={(step, moduleId) => {
              if (step === 'news') {
                handleOpenNews();
              } else if (moduleId) {
                handleOpenModule(moduleId, step);
              }
            }}
            onChangeTodayExplore={handleChangeTodayExplore}
          />
          {isNewsOpen && (
            <DailyNewsModal
              onClose={() => setIsNewsOpen(false)}
              onComplete={handleCompleteNews}
            />
          )}
        </>
      )}
    </ActivityGuideContext.Provider>
  );
}

export default App;
