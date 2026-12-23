# 생각 놀이터 (v0.5 정적 PWA 프로토타입)

초등 4~5학년(`둘째`)이 12인치 안드로이드 태블릿(가로 1280×800 이상)에서 손으로 직접 조작하며 사고력 규칙을 발견할 수 있도록 만든 **정적 프론트엔드 전용 학습 PWA**입니다.

- **백엔드·DB·관리 API 없음**: 정적 호스팅만으로 동작하며, 기록은 기기 내 `localStorage`에 저장됩니다.
- **시간·점수 압박 배제**: 화면 어디에도 점수, 순위, 카운트다운, 경과 시간, 타이머를 표시하지 않습니다. `duration_sec`는 내부 기록 전용이며 60초 무조작 시 자동 일시정지됩니다.
- **개인정보 최소화**: 호칭(`둘째`)만 사용하며 실명·사진 등 개인정보를 저장하지 않습니다.

---

## 1. 구현된 활동 모듈 (1단계 2종)

1. **양팔저울 추리 (`balance-scale`, math / puzzle)**
   - 동전을 좌·우 접시에 드래그(또는 탭 배치) 후 `저울 측정하기` → 무게 차이에 따른 SVG 기울기 애니메이션
   - 기본 모드(방향 인지): 동전 8개, 가짜 동전 1개(가벼움), 최소 2회 측정 목표
   - 도전/출제 모드(방향 미인지 옵션): 가벼움/무거움 미인지 시 8개 기준 최소 3회 측정 필요함을 규칙 배지에 명시
   - 출제 모드: 동전 개수(6~12개), 가짜 동전 번호, 무게 조건(가벼움/무거움/방향 모름) 설정 후 저장
2. **바둑돌 님 게임 (`nim-stones`, math / puzzle)**
   - 규칙 고정: 1줄 바둑돌(기본 15개), 한 턴에 1~3개 가져오기, 마지막 돌을 가져가는 사람이 승리(Normal play)
   - 컴퓨터 대결: `입문`(부분 실수 포함), `도전`(필승 전략)
   - 힌트: `4개 묶음(4의 배수 남기기)` 시각적 하이라이트 + 3단계 힌트(`힌트 1 → 힌트 2 → 풀이`)
   - 패배 시 벌점 없이 `다시 해보기` + `"왜 졌을까?"` 선택 회고 입력(`reflection_text`)
   - 출제 모드: 시작 바둑돌 수(10~30개), 1턴 최대 개수(2~5개) 변경 후 같은 태블릿에서 **2인 교대 대결**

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
