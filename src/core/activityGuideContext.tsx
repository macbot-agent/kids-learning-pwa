import { createContext, useContext } from 'react';
import type { CourseStepKey } from './course';
import type { ModuleGuide } from '../data/moduleGuides';

export interface ActivityGuideContextValue {
  moduleId: string | null;
  guide: ModuleGuide | null;
  activeCourseStep: CourseStepKey | null;
  onOpenGoalCard: () => void;
  onCompleteCourseStep: () => void;
}

export const ActivityGuideContext = createContext<ActivityGuideContextValue>({
  moduleId: null,
  guide: null,
  activeCourseStep: null,
  onOpenGoalCard: () => {},
  onCompleteCourseStep: () => {}
});

export function useActivityGuide() {
  return useContext(ActivityGuideContext);
}
