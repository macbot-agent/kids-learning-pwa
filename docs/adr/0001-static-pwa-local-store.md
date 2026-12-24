# ADR-0001: 정적 PWA 및 LocalActivityStore 추상화 채택

- **상태**: 채택됨 (Accepted)
- **날짜**: 2026-12-23

## 배경 (Context)
초등 4~5학년 아이가 12인치 안드로이드 태블릿에서 가정 내 와이파이가 불안정하거나 오프라인인 상황에서도 즉시 실행해 사용할 수 있어야 합니다. 별도 서버 운영 비용, 계정 로그인, 개인정보(실명·이메일·사진) 수집 부담 없이 무료로 배포·유지보수할 수 있는 구조가 필요했습니다.

## 결정 (Decision)
1. **순수 정적 PWA**: React + TypeScript + Vite + `vite-plugin-pwa`로 빌드해 GitHub Pages에 정적 배포하고, 외부 CDN 폰트·리소스를 제거해 완전 오프라인 캐시(`generateSW`)를 보장한다.
2. **`ActivityStore` 인터페이스 분리**: 모든 모듈은 `localStorage`에 직접 접근하지 않고 `ActivityStore` 인터페이스(`saveResult`, `updateResult`, `getResults`, `saveCustomItem`, `exportAll`)만 의존한다.
3. **부모용 기록 내보내기**: 앱 내부에 부모 관리 화면이나 PIN을 두지 않고, 로비 우측 하단의 미세한 아이콘을 3초 길게 눌러 JSON 파일(`learning-app-export-YYYY-MM-DD.json`)을 내보낸다.

## 결과 (Consequences)
- **장점**: 서버·DB 유지비 0원, 오프라인 완벽 동작, 개인정보 외부 유출 위험 0.
- **트레이드오프**: 기기 간 실시간 동기화는 지원하지 않으나, 추후 `RemoteActivityStore` 구현체로 주입부(`src/App.tsx`)만 교체하면 모듈 코드 수정 없이 확장 가능.
