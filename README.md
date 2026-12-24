# 생각 놀이터 (v0.5 정적 PWA 프로토타입)

초등 4~5학년(`둘째`)이 12인치 안드로이드 태블릿(가로 1280×800 이상)에서 손으로 직접 조작하며 사고력 규칙을 발견할 수 있도록 만든 **정적 프론트엔드 전용 학습 PWA**입니다.

- **백엔드·DB·관리 API 없음**: 정적 호스팅만으로 동작하며, 기록은 기기 내 `localStorage`에 저장됩니다.
- **시간·점수 압박 배제**: 화면 어디에도 점수, 순위, 카운트다운, 경과 시간, 타이머를 표시하지 않습니다. `duration_sec`는 내부 기록 전용이며 60초 무조작 시 자동 일시정지됩니다.
- **개인정보 최소화**: 호칭(`둘째`)만 사용하며 실명·사진 등 개인정보를 저장하지 않습니다.

---

## 1. 구현된 활동 모듈 (v0.9 총 8종)

1. **양팔저울 추리 (`balance-scale`, math / puzzle)**
   - 동전을 좌·우 접시에 드래그(또는 탭 배치) 후 `저울 측정하기` → 무게 차이에 따른 SVG 기울기 애니메이션
   - 기본 모드(방향 인지)·도전 모드(방향 미인지 8개 기준 최소 3회 규칙 배지 명시)·출제 모드·난이도별 **새 문제 자동 생성**
2. **바둑돌 님 게임 (`nim-stones`, math / puzzle)**
   - 1줄 바둑돌 Normal play(기본 15개, 한 턴 1~3개, 마지막 돌 승리), 컴퓨터 `입문`/`도전`(필승 전략), `4개 묶음` 시각적 하이라이트
   - 패배 즉시 세션 저장 + `"왜 졌을까?"` 선택 회고 업데이트, 2인 교대 대결 출제 모드, 공정한 **새 판 자동 생성**
3. **물통 옮겨 담기 (`water-jug`, math / puzzle)**
   - 눈금 없는 물통 두 개로 채우기·비우기·붓기를 조합해 목표 용량 만들기 (SVG 수위 애니메이션)
   - BFS 기반 최소 이동 횟수 및 출제 모드 해 존재 여부 자동 검증 + 난이도별 **새 문제 자동 생성**
4. **지레 · 모빌 균형 (`lever-balance`, science / simulation)**
   - 눈금(-5~+5)에 추를 올려 `무게 × 거리` 회전력 균형을 실험하는 과학 시뮬레이션
   - 힌트 연동 `무게 × 거리` 보조 라벨, 해 존재 검증 출제 모드 + 난이도별 **새 문제 자동 생성**
5. **기사의 여행 (`knights-tour`, math / puzzle)**
   - 체스 기사를 L자로 움직여 모든 칸을 한 번씩 방문하는 경로 탐색 퍼즐 (`5×5 입문` ~ `10×10`)
   - 홀수 보드 색상 패리티 경고, 3단계 힌트(전략 안내 → Warnsdorff 이동 수 → 비동기 백트래킹 완주 검증 `✓/✕/?/★`) 및 `LocalActivityStore` 연동
6. **카드 확률 실험실 (`card-probability`, math / simulation)**
   - 입문 미니 덱(10장 중 3장, 120가지) → 52장 포커 족보 경우의 수 조립(로열·스플·포카드·풀하우스·투페어) → 100/1,000판 고속 뽑기 실험 확률 vs 수학 확률 비교
7. **생각 저울 딜레마 (`thought-dilemma`, philosophy / dilemma)**
   - 일상 딜레마 6종 + 마이클 샌델 3부작(《정의란 무엇인가》·《공정하다는 착각》·《돈으로 살 수 없는 것들》) 9종
   - 책별 테마 필터, 근거 카드 생각 저울, **2단계 「조건이 바뀌면?」(Twist)** 및 중립 거울 피드백(`outcome_type: 'reflected' | 'explored'`)
8. **돈으로 살 수 있을까? (`market-limits`, philosophy / dilemma)**
   - 《돈으로 살 수 없는 것들》 기반 3개 팩 12종 상황 카드를 3개 가치 구역(`사도 괜찮아` / `조건부 괜찮아` / `사면 망가져`)으로 분류
   - 카드 배치 시 구역별 **반대 관점 질문 카드** 즉시 표시 및 가치 기준 기록

> 전체 아키텍처와 의사결정 문맥은 [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) 및 [`docs/adr/`](./docs/adr/)에 정리되어 있습니다.

---

## 2. 로컬 실행 및 검증

> 요구 환경: Node.js 20 이상, npm

```bash
# 1) 의존성 설치
npm install

# 2) 개발 서버 실행
npm run dev

# 3) 핵심 수학 로직 단위 테스트 실행 (Vitest)
npm test

# 4) 프로덕션 정적 빌드 및 미리보기
npm run build
npm run preview
```

---

## 3. 정적 빌드 및 배포 방법

`npm run build`를 실행하면 `dist/` 폴더에 완전한 정적 파일(서비스 워커·웹 매니페스트·오프라인 캐시 포함)이 생성됩니다.

- **Cloudflare Pages**: 저장소 연결 후 Build command `npm run build`, Output directory `dist`
- **GitHub Pages / Vercel / Netlify**: 정적 사이트로 `dist/` 배포 (HTTPS 환경에서 PWA 설치 및 오프라인 캐시 자동 활성화)
- **로컬 LAN 테스트 (태블릿 확인용)**:
  ```bash
  npm run preview -- --host
  ```
  단, 안드로이드 크롬에서 서비스 워커·PWA 설치를 테스트하려면 HTTPS 주소(예: Cloudflare Pages, Netlify, Tailscale HTTPS 등)로 접속하는 것을 권장합니다.

---

## 4. 12인치 안드로이드 태블릿 PWA 설치 가이드

1. 태블릿 **Chrome** 브라우저에서 배포된 HTTPS 주소로 접속합니다.
2. 주소창 오른쪽의 **설치 아이콘** 또는 우측 상단 **⋮ 메뉴 → 홈 화면에 추가(앱 설치)**를 탭합니다.
3. 홈 화면에 생성된 **생각 놀이터** 아이콘으로 실행하면 주소창 없는 전체 화면(`standalone`)·가로 고정(`landscape`) 모드로 실행됩니다.
4. 최초 1회 실행 후에는 정적 자산이 오프라인 캐시되어 와이파이가 끊겨도 동일하게 사용할 수 있습니다.
5. 태블릿을 세로로 돌리면 부드러운 가로 회전 안내 오버레이가 표시됩니다.

---

## 5. 부모용 JSON 기록 내보내기 (3초 길게 누르기)

- 앱 안에 별도의 부모 관리 화면이나 PIN은 두지 않았습니다.
- **로비 화면 우측 하단 구석**의 연한 다운로드 아이콘을 **3초 동안 길게 누르면** 원형 진행 링이 채워진 뒤 `learning-app-export-YYYY-MM-DD.json` 파일이 다운로드됩니다.
- 내보낸 JSON에는 다음 데이터가 포함됩니다:
  - `results` (`localStorage` 키: `learning_app.results.v1`, `max_hint_level`: `0`=미사용, `1`=힌트 1, `2`=힌트 2, `3`=풀이)
  - `custom_items` (`localStorage` 키: `learning_app.custom_items.v1`)

---

## 6. 2단계 확장 지점

1. **저장소 교체 (`src/core/activity.ts`, `src/core/localStore.ts`)**
   - 모든 활동 모듈은 `ActivityStore` 인터페이스만 주입받아 사용합니다.
   - 2단계에서 `RemoteActivityStore implements ActivityStore`를 구현하고 `src/App.tsx`에서 주입 객체만 교체하면 모듈 코드를 수정하지 않고 서버/DB 동기화로 전환할 수 있습니다.
2. **새 활동 모듈 추가 (`src/modules/registry.ts`, `src/data/<moduleId>.json`)**
   - `Subject` (`math | science | philosophy | reading | creative`)와 `InteractionType` (`puzzle | simulation | dilemma | story | creator`)에 맞춰 새 모듈 컴포넌트를 작성하고 `src/modules/registry.ts`에 `React.lazy()`로 등록하면 로비에 과목별 카드가 자동 렌더링됩니다.
