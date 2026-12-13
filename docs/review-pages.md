# PRレビュー用GitHub Pages

2026-11-10のPOのチャット依頼に基づく。[Issue #10](https://github.com/Murata-11/photo-server/issues/10)。製品アプリとは別の、公開の静的レビュー資料である。仕様の承認・製品実装の完了を意味しない。

## 現行の位置付け

通常の仕様レビューには[ローカルStorybookとチャット](workflow.md#要望から仕様合意まで)を使い、Pagesへの公開は承認や着手の条件にしない。既存のGitHub ActionsによるPRプレビューのビルド・公開設定は維持する。同一リポジトリの実装PRでも公開処理が動き得るため、動画や非公開データはリポジトリに含めない。

## ページ構成

通常のベースURLは `https://murata-11.github.io/photo-server/`。実際のURLはGitHub Pages設定で確認する。

| パス                          | 内容                            |
| ----------------------------- | ------------------------------- |
| `/`                           | 公開中のPR一覧                  |
| `/pr/<番号>/`                 | そのPRのドキュメントトップ      |
| `/pr/<番号>/storybook/`       | Storybook                       |
| `/pr/<番号>/api/`             | Swagger UI                      |
| `/pr/<番号>/api/openapi.yaml` | リポジトリからコピーしたAPI定義 |
| `/pr/<番号>/revision.html`    | 対象PR・コミットSHA             |

トップ・Storybook・APIを同じ成果物として配置する。リンクは相対パスなのでリポジトリ名やPRのサブパスに依存しない。mainの製品仕様ページを別途最新として公開する機能は含まない。

## GitHub側の初期設定

1. このPRをレビュー・マージする。公開側の `workflow_run` はmainに存在する必要があるため、導入PR自身ではPagesへの公開は動かない。
2. リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に設定する。リポジトリの公開範囲は変更しない。
3. **Settings → Actions → General → Workflow permissions** で、ワークフローからPRコメントを作成できることを確認する。組織のポリシーで書込権限が禁止されている場合は管理者が調整する。
4. `github-pages` environmentのデプロイ許可ブランチにmainを許可する。必要な承認者設定がある場合、公開は承認待ちになる。
5. 同じリポジトリのPRを作成するか、既存PRにコミットをpushする。`review-build` が成功した後、`review-pages` が成功し、PRのBotコメントのリンクから両ページを確認する。

Pages設定APIは作業環境からForbiddenとなったため、現在の有効化状態は未確認。コードの追加だけでは、Pagesの設定完了・実サイトの公開成功とは扱わない。PAT・有料サービスは追加しない。

## ビルドと公開

- `review-build`（`.github/workflows/storybook.yml`）はread-only権限でPRのhead SHAをcheckoutし、固定依存を導入、更新・削除処理のテスト、Storybook型検査・静的ビルド、OpenAPIの構文・参照検証を行う。mainへのpushと手動実行では生成までを確認する。
- PRでは `review-site` artifactを3日間保持する。OpenAPIの正は `api/openapi.yaml` で、閲覧用にコピーする。仕様を別に手書き管理しない。
- `review-pages` は成功したPRビルドを受けて起動する。mainの公開処理だけを実行し、PRのコードやartifactのJSを公開ジョブでは実行しない。同一リポジトリのPRだけを対象とし、既にcloseされたPRや古いSHAの結果は公開しない。forkはビルドのみ。
- 成果物の隠しパス、シンボリックリンク、必須ファイルの欠落、上限超過を拒否し、対象PRのHTML・インデックスを最新へ更新する。開いたままの画面の遅延読み込みを保つため、`storybook/assets`の旧ファイルもPRのcloseまで保持する。新しい成果物の同名ファイルを優先し、旧ファイルとの結合後にも同じファイル数・容量・パス検証を行う。上限超過時は既存公開物を変更せず失敗させる。`gh-pages` ブランチは複数PRの成果物の保存用であり、GitHub PagesのSourceには指定しない。force pushはしない。
- Pages全体を一つのartifactとして公式Pages Actionsでデプロイし、成功後にPRの同じBotコメントを更新する。公開処理はリポジトリ全体で直列化する。
- PRのclose時は `pull_request_target` でmainの処理だけを実行し、該当フォルダを削除して再デプロイする。マージでも同じ。Git履歴には過去の静的資料が残るため、秘密情報の削除手段には使わない。

短時間に多数の公開イベントが重なると、GitHubのconcurrency制御で待機中の古い実行が置き換わる場合がある。リンクが付かないPRでは最新の `review-build` を再実行する。

公開失敗は `review-pages` のログで確認する。修正後は失敗ジョブを再実行する。古いSHAなら、PRの最新コミットに対する `review-build` を再実行する。公開設定が整うまで、ビルドのartifactはActionsからダウンロードして確認できる。

## 公開範囲と制約

リポジトリと同じく、閲覧者をPOだけには限定しない。実写真、個人情報、秘密値をStoryやAPI例に含めない。Swagger UIは実行操作と外部validatorを無効化し、UI資産も同梱する。APIの認証・権限や本番アプリの公開設定は変更しない。

PR更新のビルドが失敗した場合、最後に公開成功した版が残る。Botコメントと `revision.html` のSHAを、レビュー対象コミットと照合する。closeから削除の反映にもActions実行・Pages配信の時間がかかる。

レビュー資料のビルド・公開は、実装品質を確認する `dod-check` とは別のワークフローで動く。Pagesの公開や閲覧は、CIの成功やPOによる承認の代わりにならない。

## 導入時の検証記録

2026-11-10、ローカルでfrozen-lockfile導入、`build:review`、公開データの検証・更新・削除テスト3件、既存の構造検査テスト8件、整形、Lint、Knip、actionlint 1.7.7、`git diff --check` が成功。pnpm auditはHigh/Critical 0件、Moderate 1件。

Chromium/Playwrightで `/photo-server/pr/10/` 相当のサブパスからトップ、Storybook、Swagger UIの7操作、YAML取得、Try it out無効を確認。pageerrorと外部リクエストは0件。ローカルのbare Gitリポジトリで初回保存、別PR追加、既存PR削除を実行し、他PRの保持とソースファイル非公開を確認した。

実GitHub Pagesへの公開・PRコメントの更新は未実施。導入PRのマージとGitHub側の設定後に確認する。既存 `dod-check` のアプリ未実装による失敗は解消対象外。Storybookの既知のチャンクサイズ警告とクラウド環境のグローバル設定保存警告は継続する。Swagger UIの推移的依存 `@scarf/scarf` のインストールスクリプトはpnpmの許可リストに追加せず、無効のまま表示できることを確認した。

## 実サイトでのレビュー確認項目

確認用PRの作成後、次を確認する。結果はそのPRに記録し、実行前に成功と扱わない。

- `review-build` と、後続の `review-pages` が成功している。
- Botコメントにトップ・Storybook・OpenAPIへのリンクがある。
- トップから両方の閲覧ページを開ける。
- `revision.html` のSHAが、確認対象PRの最新コミットと一致する。
- Swagger UIにAPI操作が表示され、元のYAMLを取得できる。
- PR更新後は同じコメントが更新され、close後は該当PRのページが削除される。

既存 `dod-check` の失敗と、レビュー資料の公開結果は別に確認する。

## 公開更新中の古い画面

開いたままのStorybookは、表示後に別StoryのJSを遅延取得する。旧assetsを即時削除すると、古いHTMLや実行中JSが参照するハッシュ付きファイルが消え、`Failed to fetch dynamically imported module`となる。PR #29で公開ファイル名とエラーに出た旧ファイル名の不一致を確認した。

旧assetsの保持は本変更がmainへマージされた後の公開更新から有効。既に削除されたファイルを復元するものではない。現在エラーが出ているタブはページ全体を再読み込みして最新のインデックスへ切り替える。PR close時は旧assetsも含めて削除する。公開権限のある処理は引き続きmainだけを実行し、PRブランチのコードを公開ジョブで実行しない。
