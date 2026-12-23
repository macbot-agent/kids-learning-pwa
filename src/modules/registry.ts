import { lazy } from 'react';
import type { ActivityModule } from '../core/activity';

export const ACTIVITY_MODULES: ActivityModule[] = [
  {
    id: 'balance-scale',
    title: '양팔저울 추리',
    subtitle: '동전을 양쪽 접시에 올려 무게를 비교하고 가짜 동전 1개를 찾아내요.',
    subject: 'math',
    interactionType: 'puzzle',
    accentColor: '#2A6F97',
    badgeText: '추리 퍼즐 · 출제 가능',
    component: lazy(() => import('./balance-scale/BalanceScaleActivity'))
  },
  {
    id: 'nim-stones',
    title: '바둑돌 님 게임',
    subtitle: '한 줄 바둑돌에서 1~3개씩 가져가며 마지막 돌을 차지하는 필승 규칙을 발견해요.',
    subject: 'math',
    interactionType: 'puzzle',
    accentColor: '#2A9D8F',
    badgeText: '전략 대결 · 2인 모드',
    component: lazy(() => import('./nim-stones/NimStonesActivity'))
  }
];
