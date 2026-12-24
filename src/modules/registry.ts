import { lazy } from 'react';
import type { ActivityModule } from '../core/activity';

export const ACTIVITY_MODULES: ActivityModule[] = [
  {
    id: 'balance-scale',
    title: '양팔저울 추리',
    subtitle: '동전을 양쪽 접시에 올려 무게를 비교하고 가짜 동전 1개를 찾아내요.',
    subject: 'math',
    interactionType: 'puzzle',
    icon: 'balance-scale',
    accentColor: '#2A6F97',
    badgeText: '추리 퍼즐 · 자동 출제',
    component: lazy(() => import('./balance-scale/BalanceScaleActivity'))
  },
  {
    id: 'nim-stones',
    title: '바둑돌 님 게임',
    subtitle: '한 줄 바둑돌에서 1~3개씩 가져가며 마지막 돌을 차지하는 필승 규칙을 발견해요.',
    subject: 'math',
    interactionType: 'puzzle',
    icon: 'nim-stones',
    accentColor: '#2A9D8F',
    badgeText: '전략 대결 · 2인 모드',
    component: lazy(() => import('./nim-stones/NimStonesActivity'))
  },
  {
    id: 'water-jug',
    title: '물통 옮겨 담기',
    subtitle: '눈금 없는 물통 두 개로 채우기·비우기·붓기를 조합해 목표 물의 양을 만들어요.',
    subject: 'math',
    interactionType: 'puzzle',
    icon: 'water-jug',
    accentColor: '#0284C7',
    badgeText: '상태 탐색 · 출제 가능',
    component: lazy(() => import('./water-jug/WaterJugActivity'))
  },
  {
    id: 'lever-balance',
    title: '지레 · 모빌 균형',
    subtitle: '추의 무게와 중심에서의 거리를 조절하며 지레가 수평이 되는 법칙을 실험해요.',
    subject: 'science',
    interactionType: 'simulation',
    icon: 'lever-balance',
    accentColor: '#D97706',
    badgeText: '과학 실험 · 모빌 만들기',
    component: lazy(() => import('./lever-balance/LeverBalanceActivity'))
  },
  {
    id: 'thought-dilemma',
    title: '생각 저울 딜레마',
    subtitle: '정답이 없는 일상·윤리 상황에서 양쪽 근거를 저울에 올려보고 내 생각을 정리해요.',
    subject: 'philosophy',
    interactionType: 'dilemma',
    icon: 'thought-dilemma',
    accentColor: '#7C3AED',
    badgeText: '철학 · 관점 비교',
    component: lazy(() => import('./thought-dilemma/ThoughtDilemmaActivity'))
  },
  {
    id: 'knights-tour',
    title: '기사의 여행',
    subtitle: '체스 기사를 L자로 움직여 같은 칸을 두 번 밟지 않고 모든 칸을 방문해요.',
    subject: 'math',
    interactionType: 'puzzle',
    icon: 'knights-tour',
    accentColor: '#1E6B43',
    badgeText: '경로 탐색 · 5×5~10×10',
    component: lazy(() => import('./knights-tour/KnightsTourActivity'))
  },
  {
    id: 'market-limits',
    title: '돈으로 살 수 있을까?',
    subtitle: '일상·학교 사례를 세 구역으로 분류하며 돈과 가치의 경계를 탐구해요.',
    subject: 'philosophy',
    interactionType: 'dilemma',
    icon: 'market-limits',
    accentColor: '#C05621',
    badgeText: '샌델 철학 · 가치 분류',
    component: lazy(() => import('./market-limits/MarketLimitsActivity'))
  },
  {
    id: 'card-probability',
    title: '카드 확률 실험실',
    subtitle: '미니 덱부터 52장 포커까지, 족보 경우의 수를 조립하고 1,000판 뽑기로 확률을 실험해요.',
    subject: 'math',
    interactionType: 'simulation',
    icon: 'card-probability',
    accentColor: '#BE123C',
    badgeText: '경우의 수 · 확률 실험',
    component: lazy(() => import('./card-probability/CardProbabilityActivity'))
  },
  {
    id: 'prime-cipher',
    title: '합성수 암호',
    subtitle: '큰 숫자를 소수 블록으로 쪼개고, 친구에게 낼 암호를 직접 만들어요.',
    subject: 'math',
    interactionType: 'puzzle',
    icon: 'prime-cipher',
    accentColor: '#6D28D9',
    badgeText: '교과 · 소인수분해 전파 게임',
    component: lazy(() => import('./prime-cipher/PrimeCipherActivity'))
  }
];
