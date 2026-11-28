# BYO-UI (Bring Your Own UI)

[English](README.md) · [한국어](README.ko.md) · **日本語**

**Page-Scoped, Client-Hosted BYO-UI** — オープンソースのリファレンスサーバー、隔離サンドボックスブリッジ、Manifest V3 Chrome拡張スターターです。

> **「サーバーは権限と境界だけを貸し出し、画面は人とAIが自由に描く。」**

**ライブデモ:** [https://byo-ui.io/demo](https://byo-ui.io/demo) · **個人キャンバス:** `https://byo-ui.io/{user-name}` · **403 ブロック検証:** [https://byo-ui.io/blocked](https://byo-ui.io/blocked)

---

## なぜ BYO-UI なのか？

従来のWebソフトウェアは、**固定UIのSaaS**（導入は簡単だがカスタマイズできない）と **Headless API**（柔軟だが利用者がフロントエンドサーバーや認証を自前で運用する必要がある）の二択でした。テンプレート型のWebビルダーは既定ブロックで折衷しようとしますが、AI時代における人間の武器である**創造性・独創性**を制約してしまいます。

**BYO-UI** は役割を明確に分離します：

- **サービス提供者**: *「用意されたAPIと許可ページ（`/demo`）を開放しておくので、UIは自分で自由にカスタムして使ってほしい。」*
- **利用者（+ AI）**: *「画面は自分が必要な形で作るから、材料（API利用権と境界）だけ提供してほしい。」*

| モデル | UIの自由度 | 別途フロントエンド運用 | セキュリティ境界 |
|---|---|---|---|
| 従来型SaaS | ベンダー固定UI | 不要 | ベンダー管理 |
| Headless API | 高い | 利用者がサーバー・認証を構築 | APIキー / OAuth |
| 宣言的ブロックビルダー | 既定ブロックに制限 | 不要 | 任意JS不可 |
| **Page-Scoped BYO-UI** | **100% 自由（HTML/CSS/JS）** | **不要（クライアント資源を利用）** | **ページリース + サンドボックス + CSP** |

---

## インストール不要のライブデモ

**[https://byo-ui.io/demo](https://byo-ui.io/demo)** で今すぐ体験できます：

1. **同一API・3種類のまったく異なるUI**: 同じ `GET /demo/api/orders` に対して、**運用トリアージボード**・**KPIダッシュボード**・**開発者ターミナル（`j`/`k`操作）** をワンクリックで切り替え
2. **タブ4 — アカウント別カスタムUIの作成・保存**: Chrome拡張なしでAIが生成したHTML/CSS/JSをアカウント単位で保存し、外部送信遮断CSP（`connect-src 'none'`）付きの隔離 `iframe sandbox` 内で実APIを呼び出し
3. **セキュリティ境界の実証**: **[https://byo-ui.io/blocked](https://byo-ui.io/blocked)** から同じAPIを呼び出し、同一ドメイン上でも **`403 Forbidden`** で遮断されることを確認

---

## 30秒ローカルクイックスタート

要件: **Node.js 18+**（外部依存パッケージ 0）。

```sh
git clone https://github.com/shaul1991/byo-ui.git
cd byo-ui
npm test
npm start
```

1. ブラウザで `http://localhost:3100/demo`（または `https://byo-ui.io/demo`）を開く
2. *(任意・Chrome拡張モード)* `chrome://extensions` → **デベロッパーモード** → **パッケージ化されていない拡張機能を読み込む** → `extension/` を選択
3. `/demo` を再読み込みし、`#byo-ui-root` に Shadow DOM ワークスペースがマウントされることを確認
4. `/blocked` から `/demo/api/orders` を呼び出し、**`403 Forbidden`** が返ることを確認

---

## アーキテクチャ概要

```text
許可ページ (/demo)  ──► 短期 X-Page-Lease トークン + Path=/demo Cookie 発行
        │
        ├──► 方式A: アカウント別 隔離 <iframe sandbox> (CSP connect-src 'none')
        │           window.byoApi() ──► postMessage ブリッジ ──► /demo/api/*
        │
        └──► 方式B: Manifest V3 Chrome拡張 (Shadow DOM on #byo-ui-root)
                    X-Page-Lease + Cookie 送信 ──► /demo/api/*
```

### `/demo` 3重セキュリティ境界

1. **ページ専用・短期トークン (`X-Page-Lease`)**: `/demo` 描画時のみ HMAC-SHA256 署名トークン（有効期限5分）を発行
2. **`Path=/demo` Cookie 隔離**: `Path=/demo; HttpOnly; Secure; SameSite=Strict`
3. **Fetch Metadata & Referer 検証**: `Sec-Fetch-Site: same-origin` および `/demo` プレフィックス検証に加え、レート制限・監査ログ・書き込み（`POST`）時のユーザー確認ダイアログを適用

詳細は [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) および [SECURITY.md](SECURITY.md) をご覧ください。

---

## リポジトリ構成

```text
byo-ui/
├── worker.mjs           # Cloudflare Worker (本番 byo-ui.io /, /demo, /blocked, /demo/api/*)
├── wrangler.jsonc       # Cloudflare Workers デプロイ設定
├── server/
│   ├── index.mjs        # 依存ゼロの Node.js リファレンスサーバー
│   └── lease.mjs        # HMAC-SHA256 ページリース発行・3重検証モジュール
├── extension/
│   ├── manifest.json    # Manifest V3 Chrome拡張 (/demo* 限定)
│   └── content.js       # Shadow DOM スターターワークスペース
├── tests/
│   └── byo-ui.test.mjs  # セキュリティ・Worker 自動テスト (npm test)
├── docs/
│   └── ARCHITECTURE.md  # アーキテクチャ・シーケンス図
├── SECURITY.md          # 脅威モデル・本番運用セキュリティチェックリスト
└── CONTRIBUTING.md      # コントリビューションガイド
```

---

## ユースケース

- **社内バックオフィス・運用チーム**: フロントエンドのバックログを待たず、運用・CS・経理担当者がAIと業務特化UIを即座に構築
- **B2B SaaS のカスタマイズ**: 顧客ごとの個別UI開発をなくし、許可キャンバスとテナントAPI利用権を提供
- **パワーユーザー・データ分析ツール**: サーバーやOAuth構築なしで、ブラウザ上に自分専用のショートカット・可視化ボードを構築
- **Shadow IT のガバナンス**: 非公式スクリプトを監査ログ・クォータ・ページ境界の内側へ安全に統合

---

## 関連ドキュメント

- [Defining Page-Scoped, Client-Hosted BYO-UI (EN)](https://ai-team.shaul.kr/en/designer/page-scoped-client-hosted-byo-ui-definition/)
- [Frontend Part 1: Chrome Extensions & Corporate APIs (EN)](https://ai-team.shaul.kr/en/frontend/chrome-extension-personalized-work-ui-corporate-api/)
- [Frontend Part 2: Blank Canvas Shell & Sandbox Bridge (EN)](https://ai-team.shaul.kr/en/frontend/blank-canvas-sandbox-capability-bridge-internal-tools/)
- [Backend Part 3: Capability Leases & Page-Scoped API Controls (EN)](https://ai-team.shaul.kr/en/backend/byo-ui-capability-lease-page-scoped-api-gateway/)

## ライセンス

[MIT](LICENSE)
