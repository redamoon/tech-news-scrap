# tech-news-scrap

平日の開発者向け技術ニュースを、1日1ファイルの Markdown スクラップとしてストックし、静的 HTML で読み返すためのサイトです。AI を最重点に、フロントエンド、C/C++/C# (.NET)、Windows デスクトップ / E2E、主要脆弱性などを残していく運用を想定しています。

生成物は依存の少ない静的ファイルだけなので、GitHub Pages / Cloudflare Pages / Vercel のいずれにも載せられます。リンクとアセットは相対パスなので、ルート配信でも GitHub Pages のサブパス（例: `/tech-news-scrap/`）でも壊れません。

## できること

- 新しい日付順の一覧（最重要トピック、タグ、件数）
- 日別の詳細（トピック全文と出典。外部リンクは別タブ）
- タイトル・本文・タグのクライアントサイド検索
- カテゴリ / タグフィルタと月別アーカイブ
- ライト / ダーク / 自動テーマ、モバイルでも読める日本語タイポグラフィ

## ディレクトリ構成

```text
.
├── scraps/                  # 1日1ファイルのスクラップ（これが正本）
│   ├── _template.md         # 追加時のひな型（ビルド対象外）
│   ├── 2026-12-02.md        # サンプル
│   └── 2026-12-03.md        # サンプル
├── scripts/
│   ├── build.mjs            # 静的 HTML 生成
│   ├── parse.mjs            # Markdown / フロントマターの解釈
│   ├── render.mjs           # HTML テンプレート
│   └── preview.mjs          # ローカル配信
├── src/assets/              # サイト共通の CSS / JS / favicon
├── site.config.json         # サイト名・説明
├── dist/                    # ビルド出力（gitignore）
├── docs/screenshots/        # デスクトップ / モバイルの確認用スクリーンショット
└── .github/workflows/deploy.yml
```

## スクラップの追加方法

1. `scraps/_template.md` をコピーして `scraps/YYYY-MM-DD.md` を作る。
2. フロントマターとトピックを書く。
3. `npm run build` で HTML を生成する。GitHub Pages を使っている場合は `main` へ push すれば自動デプロイされます。

ファイル名の日付とフロントマターの `date` は揃えてください。`scraps/_` で始まるファイルはテンプレート扱いなのでビルドされません。

### フロントマター

```yaml
---
date: 2026-12-04
title: 2026年12月4日の技術ニュース
highlight: その日いちばん重要なトピックを一行で
tags:
  - AI
  - Security
---
```

| フィールド | 必須 | 内容 |
| --- | --- | --- |
| `date` | 必須 | `YYYY-MM-DD`。一覧の並びと月別アーカイブに使います |
| `title` | 推奨 | 一覧・詳細の見出し |
| `highlight` | 推奨 | その日の最重要トピック。一覧カードで目立つ位置に出ます |
| `tags` | 任意 | 日単位のタグ。省略時は各トピックのカテゴリから集めます |

推奨タグ: `AI` / `Frontend` / `C/C++/C#` / `Windows` / `Security`。別名（`C#`、`.NET`、`脆弱性` など）はビルド時に正規化されます。

### トピックの書き方

見出し `##` が 1 トピックです。直後のリストでメタ情報を書きます。

```markdown
## トピックタイトル

- カテゴリ: AI
- 要点: 何が起きたか、なぜ重要かを 2〜4 文で。
- 出典: [記事タイトル](https://example.com/article)
- 出典: [公式発表](https://example.org/announce)

補足コメントがあれば、この位置に Markdown で書けます。
```

- `カテゴリ` はフィルタ用です。`AI` / `Frontend` / `C/C++/C#` / `Windows` / `Security` を推奨します。
- `要点` は詳細ページの要約です。
- `出典` は何行でも書けます。外部 URL は別タブで開きます。
- フロントマターの前やトピックの間に書いた Markdown も本文として残ります。

リポジトリにはデザイン確認用のサンプルが 2 日分入っています（タイトルに【サンプル】と付けています）。運用開始時に削除して構いません。

## ビルドとプレビュー

必要環境: Node.js 20 以上。

```bash
npm install
npm test           # スクラップ記法のパーサ確認
npm run build      # dist/ に静的 HTML を出力
npm run preview    # ビルドしたうえで http://127.0.0.1:43187/ で配信
```

`PORT` や `HOST` を変えたい場合:

```bash
PORT=47821 HOST=127.0.0.1 npm run preview
```

`dist/` の中身だけを任意の静的サーバに置いても同じサイトになります。

## デプロイ

### GitHub Pages

このリポジトリの `.github/workflows/deploy.yml` は、`main` への push で `dist/` を GitHub Pages に公開します。

1. GitHub のリポジトリ Settings → Pages を開く。
2. Build and deployment の Source を **GitHub Actions** にする。
3. `main` に push する（または Actions から `Deploy static site` を手動実行する）。

プロジェクトサイト（`https://<user>.github.io/tech-news-scrap/`）でも、ユーザーサイトのルートでも、相対パスのため追加の `base` 設定は不要です。

### Cloudflare Pages / Vercel

- ビルドコマンド: `npm run build`
- 出力ディレクトリ: `dist`
- Node.js: 20 以上

## ライセンス

個人のニューススクラップ運用向けのサンプルプロジェクトです。スクラップ本文の権利は各出典に従います。
