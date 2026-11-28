# BYO-UI (Bring Your Own UI)

[English](README.md) · **한국어** · [日本語](README.ja.md)

**Page-Scoped, Client-Hosted BYO-UI** — 오픈소스 레퍼런스 서버, 격리 샌드박스 브릿지, Manifest V3 Chrome Extension 스타터입니다.

> **“서버는 권한과 경계만 빌려주고, 화면은 사람과 AI가 그린다.”**

**라이브 데모:** [https://byo-ui.io/demo](https://byo-ui.io/demo) · **개인 캔버스:** `https://byo-ui.io/{user-name}` · **403 차단 테스트:** [https://byo-ui.io/blocked](https://byo-ui.io/blocked)

---

## 왜 BYO-UI인가?

기존 웹 소프트웨어는 **고정된 SaaS 대시보드**(시작은 쉽지만 커스터마이징 불가)와 **Headless API**(자유롭지만 고객이 별도 프론트 서버·인증을 직접 운영해야 함) 사이에 갇혀 있었습니다. 양산형 웹 빌더는 정해진 UI 블록으로 이를 해결하려 하지만, AI 시대의 진짜 무기인 **사람의 창의성과 독창성**을 블록 안에 가둬버립니다.

**BYO-UI**는 역할을 깔끔하게 나눕니다:

- **서비스 제공자**: *“준비되어 있는 API와 허용 페이지(`/demo`)를 열어둘 테니, UI는 네가 알아서 커스텀해서 사용해.”*
- **사용자 (+ AI)**: *“화면은 내가 필요한 대로 만들 테니, 재료(API 사용권과 경계)만 제공해 줘.”*

| 모델 | UI 표현 자유도 | 별도 프론트 호스팅 | 보안 경계 |
|---|---|---|---|
| 기존 SaaS | 공급자 고정 UI | 불필요 | 공급자 통제 |
| 기존 Headless API | 높음 | 사용자가 서버·인증 직접 운영 | API 키 / OAuth |
| 선언적 웹 빌더 | 미리 만든 블록에 제약 | 불필요 | 임의 JS 금지 |
| **Page-Scoped BYO-UI** | **100% 자유 (HTML/CSS/JS)** | **불필요 (클라이언트 자원 활용)** | **페이지 사용권 + 샌드박스 + CSP** |

---

## 설치 없이 바로 체험하기

**[https://byo-ui.io/demo](https://byo-ui.io/demo)** 에서 즉시 체험할 수 있습니다:

1. **같은 API, 전혀 다른 3가지 UI**: 동일한 `GET /demo/api/orders` 하나로 **운영팀 트리아지 보드**, **PM/임원 KPI 대시보드**, **개발자 터미널(`j`/`k`)**을 원클릭 전환
2. **4번 탭 — 계정별 커스텀 UI 직접 만들기 · 저장**: 크롬 익스텐션 없이도 AI가 만든 HTML/CSS/JS를 계정에 저장하고, 외부 유출 차단 CSP(`connect-src 'none'`)가 걸린 격리 `iframe sandbox` 안에서 실제 `/demo/api/*`를 호출
3. **보안 경계 직접 확인**: **[https://byo-ui.io/blocked](https://byo-ui.io/blocked)** 에서 같은 API를 호출해 **`403 Forbidden`** 차단을 확인

---

## 30초 로컬 빠른 시작

요구사항: **Node.js 18+** (외부 의존성 0개).

```sh
git clone https://github.com/shaul1991/byo-ui.git
cd byo-ui
npm test
npm start
```

1. 브라우저에서 `http://localhost:3100/demo` (또는 `https://byo-ui.io/demo`) 열기
2. *(선택 · 크롬 익스텐션 모드)* `chrome://extensions` → **개발자 모드** → **압축해제된 확장 프로그램 로드** → `extension/` 폴더 선택
3. `/demo` 새로고침 → `#byo-ui-root`에 Shadow DOM 커스텀 워크스페이스 마운트 확인
4. `/blocked`에서 `/demo/api/orders` 호출 시 **`403 Forbidden`** 확인

---

## 아키텍처 개요

```text
허용 페이지 (/demo)  ──► 단기 X-Page-Lease 토큰 + Path=/demo 쿠키 발급
        │
        ├──► 방식 A: 계정별 격리 <iframe sandbox> (CSP connect-src 'none')
        │            window.byoApi() ──► postMessage 브릿지 ──► /demo/api/*
        │
        └──► 방식 B: Manifest V3 크롬 익스텐션 (Shadow DOM on #byo-ui-root)
                     X-Page-Lease + 쿠키 전송 ──► /demo/api/*
```

### `/demo` 3중 보안 경계

1. **페이지 전용 단기 토큰 (`X-Page-Lease`)**: `/demo` 렌더링 시에만 HMAC-SHA256 서명 토큰(5분 TTL) 발급
2. **`Path=/demo` 쿠키 격리**: `Path=/demo; HttpOnly; Secure; SameSite=Strict`
3. **Fetch Metadata + Referer 검증**: `Sec-Fetch-Site: same-origin` 및 `/demo` 경로 검증 + Rate Limit·감사 로그·쓰기(`POST`) 사용자 승인 모달

상세 설계는 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)와 [SECURITY.md](SECURITY.md)를 참고하세요.

---

## 저장소 구조

```text
byo-ui/
├── worker.mjs           # Cloudflare Worker (라이브 byo-ui.io /, /demo, /blocked, /demo/api/*)
├── wrangler.jsonc       # Cloudflare Workers 배포 설정
├── server/
│   ├── index.mjs        # 의존성 없는 Node.js 레퍼런스 서버
│   └── lease.mjs        # HMAC-SHA256 페이지 사용권 발급·3중 검증 모듈
├── extension/
│   ├── manifest.json    # Manifest V3 크롬 익스텐션 (/demo* 한정)
│   └── content.js       # Shadow DOM 스타터 워크스페이스
├── tests/
│   └── byo-ui.test.mjs  # 보안·Worker 자동 테스트 (npm test)
├── docs/
│   └── ARCHITECTURE.md  # 아키텍처·시퀀스 다이어그램
├── SECURITY.md          # 위협 모델·프로덕션 보안 체크리스트
└── CONTRIBUTING.md      # 기여 안내
```

---

## 활용 사례

- **사내 백오피스 · 운영팀**: 프론트엔드 백로그를 기다리지 않고 운영·CS·재무 담당자가 AI로 자기 업무에 딱 맞는 화면을 구성
- **B2B SaaS 커스터마이징**: 고객사별 끝없는 UI 수정 요청 대신 허용 캔버스 페이지와 테넌트 API 사용권을 제공
- **파워유저 · 데이터 분석 툴**: 별도 서버·OAuth 구축 없이 브라우저에서 나만의 단축키·필터·알림 보드 구성
- **Shadow IT 양성화**: 비공식 스크래핑·익스텐션을 감사 로그·쿼터·페이지 경계 안으로 안전하게 흡수

---

## 관련 아키텍처 시리즈 (`ai-team.shaul.kr`)

- [Page-Scoped, Client-Hosted BYO-UI 정의](https://ai-team.shaul.kr/ko/designer/page-scoped-client-hosted-byo-ui-definition/)
- [Frontend 1편: 크롬 익스텐션 DOM 조작과 사내 API 연결](https://ai-team.shaul.kr/ko/frontend/chrome-extension-personalized-work-ui-corporate-api/)
- [Frontend 2편: 백지 셸과 격리 샌드박스 API 브릿지](https://ai-team.shaul.kr/ko/frontend/blank-canvas-sandbox-capability-bridge-internal-tools/)
- [Backend 3편: API 사용권 대여와 특정 페이지 한정 접근 통제](https://ai-team.shaul.kr/ko/backend/byo-ui-capability-lease-page-scoped-api-gateway/)

## 라이선스

[MIT](LICENSE)
