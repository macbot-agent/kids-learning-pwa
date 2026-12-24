# 생각 놀이터 (`kids-learning-pwa`) 아키텍처 및 설계 문서

## 1. 프로젝트 개요 및 대상
- **대상 사용자**: 초등 4~5학년(`둘째`), 12인치 안드로이드 태블릿 가로 화면(1280×800 이상)
- **목표**: 암기·채점 중심의 문제집 대신, 손으로 직접 조작·실험·분류하며 수학·과학·철학의 원리를 발견하는 **정적 오프라인 PWA**
- **핵심 원칙**:
  1. **완전 정적 PWA**: 백엔드·DB·외부 CDN 의존 없이 GitHub Pages 정적 배포만으로 동작 (`vite-plugin-pwa`, `display: "standalone"`, `orientation: "landscape"`).
  2. **압박 없는 탐구 UX**: 화면 어디에도 점수, 순위, 카운트다운, 경과 시간, 타이머를 노출하지 않음. `duration_sec`는 내부 기록 전용이며 60초 무조작 시 자동 일시정지.
  3. **개인정보 최소화**: 호칭(`둘째`)만 사용하며 실명·사진 등 PII 미저장. 부모용 기능은 앱 내 PIN/관리 화면 없이 로비 우측 하단 3초 롱프레스 JSON 내보내기로 분리.
  4. **태블릿 터치 접근성**: 모든 조작 버튼 `>= 48px × 48px`, `PointerEvent` 기반 드래그/탭 지원, Web Audio 효과음 + 1탭 음소거.

---

## 2. 디렉터리 구조

```text
src/
├── core/
│   ├── activity.ts          # ActivityModule, ActivityItem, ActivityResult, ActivityStore 인터페이스
│   ├── localStore.ts        # localStorage 기반 LocalActivityStore 구현체
│   ├── sound.ts             # Web Audio API 부드러운 효과음 + 진동 + 음소거 토글
│   └── useActiveDuration.ts # 60초 무조작 자동 일시정지 내부 체류 시간 훅
├── components/
│   ├── TopBar.tsx           # 상단 네비게이션 + 음소거 토글
│   ├── HintPanel.tsx        # 3단계 점진적 힌트 (힌트 1 → 힌트 2 → 풀이)
│   ├── OrientationGuard.tsx # 세로 모드 회전 안내 오버레이
│   └── ParentExportButton.tsx # 로비 구석 3초 롱프레스 JSON 내보내기
├── pages/
│   └── Lobby.tsx            # 과목별(수학·과학·철학) 모듈 카드 자동 그룹 렌더링
├── data/                    # 정적 JSON 문제은행 (water-jug, lever-balance, thought-dilemma, market-limits 등)
└── modules/
    ├── registry.ts          # React.lazy() 기반 모듈 레지스트리 (코드 스플리팅)
    ├── balance-scale/       # 양팔저울 추리 (수학/퍼즐)
    ├── nim-stones/          # 바둑돌 님 게임 (수학/퍼즐)
    ├── water-jug/           # 물통 옮겨 담기 (수학/퍼즐)
    ├── lever-balance/       # 지레·모빌 균형 (과학/시뮬레이션)
    ├── knights-tour/        # 기사의 여행 (수학/퍼즐, 5×5 입문~10×10)
    ├── card-probability/    # 카드 확률 실험실 (수학/시뮬레이션, 미니 덱 + 52장 조합·시뮬레이터)
    ├── thought-dilemma/     # 생각 저울 딜레마 (철학/딜레마, 일상 + 샌델 3부작 + 2단계 Twist)
    └── market-limits/       # 돈으로 살 수 있을까? (철학/가치 분류 보드 + 반대 관점 질문)
```

---

## 3. 활동 모듈 매트릭스 (v0.9 총 8종)

| 모듈 ID | 과목 | 유형 | 핵심 메커니즘 | 검증·기록 방식 |
| :--- | :--- | :--- | :--- | :--- |
| `balance-scale` | 수학 | 퍼즐 | 동전 드래그/탭 배치, SVG 저울 기울기, 3모드 + 출제 + 자동 출제 | 0회 측정 찍기 방지, 최대 오답 제한, `solved` |
| `nim-stones` | 수학 | 퍼즐 | 1줄 바둑돌 Normal play, 입문/도전 AI, 2인 모드, 자동 출제 | 패배 즉시 저장 + 회고 업데이트, 2인 `explored` |
| `water-jug` | 수학 | 퍼즐 | 두 물통 채우기·비우기·붓기 SVG, 출제 + 자동 출제 | BFS 최소 이동 및 해 존재 검증, `solved` |
| `lever-balance` | 과학 | 시뮬레이션 | 추 배치, `무게 × 거리` 토크 균형, 출제 + 자동 출제 | 백트래킹 해 존재 검증, `solved` |
| `knights-tour` | 수학 | 퍼즐 | `5×5 입문`~`10×10` L자 이동, 패리티 경고, 3단계 힌트 연동 | 비동기 백트래킹 완주 검증(`✓/✕/?/★`), `solved` |
| `card-probability` | 수학 | 시뮬레이션 | 미니 덱(10장) 입문, 52장 족보 경우의 수 조립, 100/1,000판 뽑기 실험 | 미니 덱 120조합 전수 검증, `solved` / `explored` |
| `thought-dilemma` | 철학 | 딜레마 | 일상 6종 + 샌델 3부작 9종, 생각 저울 + 2단계 `조건이 바뀌면?` | 정답 없음, `reflected` / `explored`, `changed_mind` 기록 |
| `market-limits` | 철학 | 딜레마 | 샌델 *돈으로 살 수 없는 것들* 3팩 12카드 3구역 분류 + 반대 질문 | 정답 없음, `reflected` / `explored`, 구역별 분포 기록 |

---

## 4. 데이터 계약 (`ActivityStore`)
- `localStorage` 키:
  - `learning_app.results.v1`: `ActivityResult[]`
  - `learning_app.custom_items.v1`: `ActivityItem[]`
- `max_hint_level`: `0`(미사용) · `1`(힌트 1) · `2`(힌트 2) · `3`(풀이)
- 추후 서버/DB 동기화가 필요해지면 `RemoteActivityStore implements ActivityStore`만 구현해 `src/App.tsx`의 주입 객체를 교체합니다.

---

## 5. 아키텍처 의사결정 기록 (ADR)
- [ADR-0001: 정적 PWA 및 LocalActivityStore 채택](./adr/0001-static-pwa-local-store.md)
- [ADR-0002: 점수·타이머 비노출 및 3단계 점진적 힌트 원칙](./adr/0002-no-timer-no-score-ux.md)
- [ADR-0003: ActivityModule 레지스트리, 코드 스플리팅 및 검증 기반 자동 출제](./adr/0003-modular-registry-and-generators.md)
- [ADR-0004: 샌델 3부작 기반 초등 철학 탐구 설계](./adr/0004-philosophy-sandel-trilogy.md)
- [ADR-0005: 카드 확률 실험실 설계 — 미니 덱에서 52장 포커까지](./adr/0005-card-probability-lab.md)
