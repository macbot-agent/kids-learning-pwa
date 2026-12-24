export interface DemoStep {
  icon: string;
  label: string;
}

export interface ModuleGuide {
  moduleId: string;
  title: string;
  goal: string;
  winCondition: string;
  stepGuide: string;
  demoSteps: [DemoStep, DemoStep, DemoStep];
}

export const MODULE_GUIDES: Record<string, ModuleGuide> = {
  'balance-scale': {
    moduleId: 'balance-scale',
    title: '양팔저울 추리',
    goal: '가짜 동전 1개를 찾아요.',
    winCondition: '정해진 횟수 안에 찾으면 성공이에요.',
    stepGuide: '동전을 양쪽 접시에 같은 개수씩 올리고, 저울 측정하기를 눌러 보세요.',
    demoSteps: [
      { icon: '🪙', label: '동전을 양쪽 접시에 같은 수로 올려요' },
      { icon: '⚖️', label: '저울 측정하기를 눌러 기울기를 봐요' },
      { icon: '🔎', label: '가짜 동전을 찾으면 정답을 골라요' }
    ]
  },
  'nim-stones': {
    moduleId: 'nim-stones',
    title: '바둑돌 님 게임',
    goal: '마지막 돌을 가져가요.',
    winCondition: '상대보다 먼저 마지막 돌을 가져가면 이겨요.',
    stepGuide: '오른쪽 끝 돌을 탭하거나 아래 버튼으로 1~3개씩 가져가 보세요.',
    demoSteps: [
      { icon: '⚫', label: '내 차례에 정해진 개수만큼 돌을 가져가요' },
      { icon: '🧩', label: '남은 돌을 몇 개씩 묶으면 유리한지 봐요' },
      { icon: '🏆', label: '마지막 돌을 내가 가져가면 승리예요' }
    ]
  },
  'water-jug': {
    moduleId: 'water-jug',
    title: '물통 옮겨 담기',
    goal: '두 물통으로 목표 물의 양을 만들어요.',
    winCondition: '어느 한 물통에 정확히 목표 양이 담기면 성공이에요.',
    stepGuide: '아래 버튼으로 물을 채우거나, 물통을 차례로 탭해 부어 보세요.',
    demoSteps: [
      { icon: '🚰', label: '물통을 가득 채우거나 비워요' },
      { icon: '🫗', label: '한 물통에서 다른 물통으로 옮겨 부어요' },
      { icon: '🎯', label: '점선 눈금(목표 양)에 정확히 맞춰요' }
    ]
  },
  'lever-balance': {
    moduleId: 'lever-balance',
    title: '지레 · 모빌 균형',
    goal: '기울어진 막대를 수평으로 만들어요.',
    winCondition: '남은 추를 모두 올려 양쪽 힘이 같아지면 성공이에요.',
    stepGuide: '아래 보관함에서 추를 고른 뒤, 원하는 눈금 칸을 탭해 올려 보세요.',
    demoSteps: [
      { icon: '🧱', label: '보관함에서 추 1개를 탭해 골라요' },
      { icon: '📏', label: '막대의 원하는 눈금 칸을 탭해 올려요' },
      { icon: '✨', label: '지침 바늘이 가운데 수평에 오면 성공이에요' }
    ]
  },
  'knights-tour': {
    moduleId: 'knights-tour',
    title: '기사의 여행',
    goal: '체스판의 모든 칸을 한 번씩 밟아요.',
    winCondition: '빈 칸 없이 끝까지 완주하면 성공이에요.',
    stepGuide: '파란 점이 뜬 칸(ㄴ자 두 칸+한 칸)을 탭해서 기사를 움직여 보세요.',
    demoSteps: [
      { icon: '♞', label: '기사는 ㄱ·ㄴ자 모양으로만 점프해요' },
      { icon: '🔵', label: '갈 수 있는 파란 점 칸 중 하나를 탭해요' },
      { icon: '🗺️', label: '막다른 길에 갇히지 않게 모든 칸을 밟아요' }
    ]
  },
  'card-probability': {
    moduleId: 'card-probability',
    title: '카드 확률 실험실',
    goal: '어떤 카드 족보가 더 자주 나올지 맞춰요.',
    winCondition: '직접 뽑아 보며 계산과 실험 결과를 비교해요.',
    stepGuide: '카드를 1번, 100번씩 뽑아 보며 예상과 실제 비율을 비교해 보세요.',
    demoSteps: [
      { icon: '🃏', label: '미니 덱이나 52장 카드 실험을 골라요' },
      { icon: '🎲', label: '카드를 여러 번 뽑아 나오는 횟수를 봐요' },
      { icon: '📊', label: '수학 계산과 실험 막대가 닮아가는지 확인해요' }
    ]
  },
  'thought-dilemma': {
    moduleId: 'thought-dilemma',
    title: '생각 저울 딜레마',
    goal: '상황을 읽고 내 생각을 골라요.',
    winCondition: '근거 카드를 놓고 내 생각을 기록하면 완료예요.',
    stepGuide: '근거 카드를 탭해 A쪽·B쪽에 올려 보고, 내 생각과 이유를 남겨 보세요.',
    demoSteps: [
      { icon: '📖', label: '상황 이야기를 읽고 두 입장을 살펴요' },
      { icon: '⚖️', label: '공감되는 근거 카드를 A·B 저울에 올려요' },
      { icon: '💬', label: '내 생각과 바뀐 조건에서의 생각을 남겨요' }
    ]
  },
  'market-limits': {
    moduleId: 'market-limits',
    title: '돈으로 살 수 있을까?',
    goal: '카드를 세 구역으로 나눠 봐요.',
    winCondition: '카드를 모두 분류하고 질문을 살펴보면 완료예요.',
    stepGuide: '카드를 탭해 고른 뒤, 위 세 구역 중 내가 생각하는 곳에 놓아 보세요.',
    demoSteps: [
      { icon: '🏷️', label: '아래 보관함에서 생각 카드를 1장 골라요' },
      { icon: '🗂️', label: '돈으로 사도 될지 세 구역 중 한 곳에 놓아요' },
      { icon: '🤔', label: '오른쪽에 뜨는 반대 질문을 읽고 생각해 봐요' }
    ]
  },
  'prime-cipher': {
    moduleId: 'prime-cipher',
    title: '합성수 암호',
    goal: '큰 숫자를 소수 블록으로 쪼개요.',
    winCondition: '모든 블록이 소수가 되면 암호를 푼 거예요.',
    stepGuide: '쪼갤 블록을 고르고, 나눌 소수를 눌러 보세요.',
    demoSteps: [
      { icon: '🔢', label: '암호 숫자를 보고 나눌 소수를 골라요' },
      { icon: '✂️', label: '블록을 두 조각으로 쪼개요' },
      { icon: '🔐', label: '모두 소수가 되면 암호 완성, 친구 암호도 만들어요' }
    ]
  }
};
