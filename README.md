# tech-news-scrap

平日の開発者向け技術ニュースを、1日1ファイルの Markdown スクラップとしてストックし、静的 HTML で読み返すためのサイトです。AI / LLM を最重点に、フロントエンド / UI、Mac、アジャイル（チーム開発・スクラム・XP）、技術書、C / C++ / .NET、Rust、Windows、脆弱性情報、ベンダー（OpenAI / Anthropic / Grok / Cursor）などを残していく運用を想定しています。

生成物は依存の少ない静的ファイルだけなので、GitHub Pages / Cloudflare Pages / Vercel のいずれにも載せられます。リンクとアセットは相対パスなので、ルート配信でも GitHub Pages のサブパス（例: `/tech-news-scrap/`）でも壊れません。

公開サイト: https://redamoon.github.io/tech-news-scrap/

## できること

- トップは **最新日だけ**。注目ピックアップとその日の項目を表示
- 記事と X のポストをタブで切り替え（件数つき。URL の `#articles` / `#x` でも開ける）
- 過去の日は `days/` のページング一覧（各日の件数とハイライト）
- 過去の半期は `archive/YYYY-H1/` / `archive/YYYY-H2/` に分離し、同じ方式でページング
- 日別の詳細（要旨、背景、主な変更点、開発者への影響、使いどころ、出典）
- 日別一覧・アーカイブでの分野 / 注目タグ / 月のフィルタ
- ライト / ダークテーマ、モバイルでも読める日本語タイポグラフィ

## 半期アーカイブ

スクラップは **6 ヶ月単位** で分けます。

| キー | 期間 |
| --- | --- |
| `YYYY-H1` | 1〜6月（上半期） |
| `YYYY-H2` | 7〜12月（下半期） |

- トップページは **現行半期の最新日だけ** を載せます。過去の日は日別一覧、過去の半期はアーカイブから開きます。
- 過去の半期は Markdown を `archive/YYYY-H1/` などへ移し、サイトではアーカイブ一覧と半期ページから開きます。
- ビルドは置き場所を見て HTML を振り分けます。`scraps/` に古い日付が残っていても、出力は `dist/archive/YYYY-H1/` 側になります（警告を出します）。

### 運用手順（半期の切り替わり）

7月1日と翌年1月1日に、現行半期が変わります。そのタイミングで次を実行します。

```bash
npm run archive -- --dry-run   # 移動対象の確認
npm run archive                # scraps/ から archive/YYYY-H1/ などへ移動
npm run build                  # dist/ を再生成
```

1. 現行以外の `scraps/YYYY-MM-DD.md` が `archive/YYYY-H1/` または `archive/YYYY-H2/` へ移る。
2. 新しい半期のスクラップはこれまでどおり `scraps/` に追加する。
3. GitHub Pages を使っている場合は `main` へ push すれば自動デプロイされる。

手動で移しても構いません。ファイル名とフロントマターの `date` は揃えたままにしてください。ビルドは `scraps/` と `archive/YYYY-H*/` の両方を読みます。

`site.config.json` の `currentPeriod` は通常 `null`（実行日の半期を自動判定）です。特定の半期を現行として固定したいときだけ `"2026-H2"` のように書いてください。

## ディレクトリ構成

```text
.
├── scraps/                      # 現行半期のスクラップ（正本）
│   ├── _template.md
│   └── 2026-12-03.md
├── archive/                     # 過去の半期（現行以外を npm run archive で移動）
├── scripts/
│   ├── build.mjs                # 静的 HTML 生成（半期へ自動振り分け）
│   ├── archive.mjs              # scraps/ → archive/YYYY-H*/ への移動
│   ├── parse.mjs
│   ├── render.mjs
│   └── preview.mjs
├── src/assets/
├── site.config.json
├── .nvmrc                       # Node.js 26（現行 LTS）
├── dist/
│   ├── index.html               # 最新日（ピックアップ + 記事/X タブ）
│   ├── days/
│   │   ├── index.html           # 現行半期の日別一覧（1ページ目）
│   │   ├── page/2.html          # 2ページ目以降（25日ずつ）
│   │   └── YYYY-MM-DD.html      # 日別詳細
│   └── archive/
│       ├── index.html           # 半期一覧
│       └── YYYY-H1/
│           ├── index.html       # 過去半期の日別一覧（1ページ目）
│           ├── page/2.html      # 2ページ目以降
│           └── days/            # 過去半期の日別 HTML
└── .github/workflows/           # CI（Node 26 で test/build）と GitHub Pages デプロイ
```

## ページ構成

| パス | 内容 |
| --- | --- |
| `/`（`index.html`） | 最新日のピックアップと、その日の記事 / X タブ |
| `/days/` | 現行半期の日別一覧（件数・ハイライト、1ページ 25 日） |
| `/days/page/N.html` | 日別一覧の 2 ページ目以降 |
| `/days/YYYY-MM-DD.html` | その日の詳細（記事 / X タブ） |
| `/archive/` | 半期アーカイブの入口 |
| `/archive/YYYY-H1/` または `/archive/YYYY-H2/` | 過去半期の日別一覧（同様にページング） |
| `/archive/YYYY-H1/page/N.html` | 過去半期一覧の 2 ページ目以降 |
| `/archive/YYYY-H1/days/YYYY-MM-DD.html` | 過去半期の日別詳細 |

トップの「日別一覧を見る」、ヘッダーの「日別」から過去日の一覧へ進めます。一覧には前へ / 次へとページ番号があります。

### 記事タブと X タブ

トップと日別ページは「記事」と「X」のタブに分けます。各タブには件数を出します。X の項目がない日は X タブを無効表示にし、パネルは出しません。

X と判定するのは次のいずれかです。

- トピックのタグが `X`
- 出典 URL のホストが `x.com` または `twitter.com`（`www` / `mobile` などのサブドメインを含む）

JavaScript が無効でも両方のパネルが本文として読めるようにしてあります（プログレッシブエンハンスメント）。有効なときは `role="tablist"` のキーボード操作（左右キー、Home / End）と `aria-selected` に対応します。`#articles` と `#x` のハッシュでタブを直接開けます。ピックアップやトピックへの `#topic-N` は、その項目があるタブを開いてからスクロールします。

## スクラップの追加方法

1. `scraps/_template.md` をコピーして `scraps/YYYY-MM-DD.md` を作る（現行半期の日付）。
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
  - AI / LLM
  - Anthropic
---
```

| フィールド | 必須 | 内容 |
| --- | --- | --- |
| `date` | 必須 | `YYYY-MM-DD`。並び、月フィルタ、半期振り分けに使います |
| `title` | 推奨 | 一覧・詳細の見出し |
| `highlight` | 推奨 | その日の最重要トピック。一覧カードで目立つ位置に出ます |
| `tags` | 任意 | 日単位のタグ。省略時は各トピックのカテゴリとタグから集めます |
| `pickup` | 任意 | `true` ならその日の先頭トピックをピックアップ。タイトルの配列なら一致するトピックを指定 |

### トピックの書き方

見出し `##` が 1 トピックです。直後のリストでメタ情報を書き、`###` で本文を分けます。

```markdown
## トピックタイトル

- カテゴリ: AI / LLM
- タグ: Anthropic
- pickup: true
- 要旨: リンク先で何が発表されたか、なぜ残すかを2〜3文で。一覧カードと注目ピックアップに出ます。
- 出典: [記事タイトル](https://example.com/article)

### 背景

リンク先が前提にしている状況や、これまでの課題を2〜4文で。

### 主な変更点

- ページに書かれている具体的な変更を箇条書きにする。

### 開発者への影響

既存コードや運用に何が変わるか。

### 使いどころ

自分の開発でいつ使うかの判断材料。
```

トップの「注目ピックアップ」に載せるトピックには `- pickup: true`（または `- ピックアップ: true`）を付けます。**最新日**の指定から最大 4 件です。4 件に満たないときは、その日の AI / Frontend / UI / Mac / アジャイル / 技術書など近い分野のトピックで補います。

### 分野と注目タグ

分野（ドメイン）:

- `AI / LLM`
- `Frontend / UI`（React / Vue / Svelte / TypeScript、CSS、デザインシステム、アクセシビリティ）
- `Mac`（macOS、Apple Silicon、Mac 向け開発ツール）
- `Windows`
- `C / C++ / .NET`
- `Rust`
- `アジャイル`（チーム開発、スクラム、XP（エクストリームプログラミング）、カンバン、ペアプログラミング、開発プロセス、エンジニアリングマネジメント）
- `技術書`（オライリージャパン、翔泳社、技術評論社などの新刊）
- `脆弱性情報`
- `Cloud / DevTools`
- `OSS`

注目タグ（ベンダー）:

- `OpenAI`
- `Anthropic`
- `Grok`
- `Cursor`

別名（`AI`、`Frontend`、`.NET`、`macOS`、`Books`、`スクラム`、`XP`、`エクストリームプログラミング`、`チーム開発`、`脆弱性`、`Claude` など）はビルド時に正規化されます。アジャイルのトピックは、本文に XP やスクラムと書いていなくても「XP」「チーム開発」などで検索できます。

## ビルドとプレビュー

必要環境: Node.js 26 以上（現行 LTS）。ローカルでは `.nvmrc` に合わせて `nvm use` できます。

```bash
npm install
npm test           # スクラップ記法と半期振り分けの確認
npm run archive -- --dry-run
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
- Node.js: 26 以上（現行 LTS）

## ライセンス

個人のニューススクラップ運用向けのサンプルプロジェクトです。スクラップ本文の権利は各出典に従います。
