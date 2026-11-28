# BYO-UI (Bring Your Own UI)

[English README](README.en.md)

**Page-Scoped, Client-Hosted BYO-UI** 레퍼런스 서버와 Manifest V3 Chrome Extension 스타터입니다.

> **“서버는 권한과 경계만 빌려주고, 화면은 사람과 AI가 그린다.”**

공급자는 고정된 UI를 강제하지 않고 **특정 허용 페이지(`/my-page`)와 단기 API 사용권(Capability Lease)**만 대여합니다. 사용자는 별도 프론트엔드 서버나 호스팅 없이 **자신의 브라우저 자원(크롬 익스텐션)** 위에서 AI와 함께 UI를 제약 없이 구성하고, 익스텐션 폴더/ZIP 파일로 동료와 가볍게 공유합니다.

---

## 라이브 데모 (`byo-ui.io`) & 30초 로컬 실행

- **라이브 데모**: `https://byo-ui.io/demo` (차단 테스트: `https://byo-ui.io/blocked`)

```sh
git clone https://github.com/shaul1991/byo-ui.git
cd byo-ui
npm test
npm start
```

1. 브라우저에서 `https://byo-ui.io/demo` 또는 `http://localhost:3100/demo` 열기
2. `chrome://extensions` → **개발자 모드** 켜기 → **압축해제된 확장 프로그램을 로드합니다** → `extension/` 폴더 선택
3. `/demo` 새로고침 → `#byo-ui-root`에 개인화 UI가 마운트되고 `/demo/api/orders`를 정상 호출
4. `/blocked`에서 같은 API 호출 시 **`403 Forbidden` 차단** 확인

---

## 핵심 경계 구조 (`/my-page` 3중 보호)

- **페이지 전용 단기 토큰 (`X-Page-Lease`)**: `/my-page` 렌더링 시에만 HMAC-SHA256 서명 토큰(기본 5분 만료) 발급
- **`Path=/my-page` 쿠키 격리**: `byo_page_lease` 쿠키에 `Path=/my-page; HttpOnly; SameSite=Strict` 적용
- **Fetch Metadata + Referer 검증**: `Sec-Fetch-Site: same-origin` 및 `Referer` 경로 검증 + 사용자별 Rate Limit·감사 로그

---

## 관련 아키텍처 시리즈 (`ai-team.shaul.kr`)

- [Page-Scoped, Client-Hosted BYO-UI 정의](https://ai-team.shaul.kr/ko/designer/page-scoped-client-hosted-byo-ui-definition/)
- [Frontend 1편: 크롬 익스텐션 DOM 조작과 사내 API 연결](https://ai-team.shaul.kr/ko/frontend/chrome-extension-personalized-work-ui-corporate-api/)
- [Frontend 2편: 백지 셸과 격리 샌드박스 API 브릿지](https://ai-team.shaul.kr/ko/frontend/blank-canvas-sandbox-capability-bridge-internal-tools/)
- [Backend 3편: API 사용권 대여와 특정 페이지 한정 접근 통제](https://ai-team.shaul.kr/ko/backend/byo-ui-capability-lease-page-scoped-api-gateway/)
