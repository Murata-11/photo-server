# 開発・検証

ローカル開発では、確認したい対象に合わせて起動方法を選びます。通常利用の導入は[初回セットアップ](setup.md)を参照してください。

| 確認したいこと                      | 起動方法                                             | ブラウザーで開く先      |
| ----------------------------------- | ---------------------------------------------------- | ----------------------- |
| ビルド済み画面と実API、DB移行・保存 | [Node.jsで直接起動](#nodejsで直接起動する開発環境)   | `http://127.0.0.1:3000` |
| 画面を編集しながら実APIを使う       | [ViteとNode.jsで起動](#nodejsで直接起動する開発環境) | `http://127.0.0.1:5173` |
| 架空の写真で表示・操作を確認する    | [Storybook](#storybook契約)                          | `http://127.0.0.1:6006` |

## 前提条件

- リポジトリのルートでNode.js 24とpnpm 10.34.9を使います。
- 開発・検証専用のチェックアウト、`.env`、DB、書き込み可能な写真ディレクトリを用意します。
- 本番コンテナは停止しません。本番の `.env` はコピーも編集もしません。本番が3000番または5432番を使用している場合は、別ホストまたはVMで作業します。
- テストの `TEST_DATABASE_URL` には、アプリ用や本番用と分けた破棄可能な専用DBを指定します。バックエンドのテストはテーブルを `TRUNCATE` し、スキーマやトリガー等の作成・削除を行います。

## Node.jsで直接起動する開発環境

前提として、3000番と開発用DBの接続先を確認します。3000番を使用中のコンテナは、この開発環境のアプリだと確認できた場合だけ停止します。Viteを使う場合は5173番も空けます。

1. リポジトリのルートに `.env` を用意します。新規の場合は `.env.example` をコピーし、既存ファイルがある場合は上書きせずに編集します。DBだけをComposeで起動する場合も、[Composeの必須項目](setup.md#3-写真保存先と設定を準備する)を指定します。`APP_ORIGIN` と `DEV_USER` は下表の開発用設定に従います。

   | 項目             | 設定                                                                                                                              |
   | ---------------- | --------------------------------------------------------------------------------------------------------------------------------- |
   | `DATABASE_URL`   | 開発用DBの `127.0.0.1:5432` に接続。ComposeのDBを使う場合はDB名・ユーザー名がともに `photo`。URL内のパスワードはURLエンコードする |
   | `PHOTO_DATA_DIR` | ローカルの開発用写真ディレクトリ。相対パスは `apps/backend` 基準                                                                  |
   | `ALLOWED_USERS`  | 異なる2つの開発用ログイン名をカンマ区切りで指定                                                                                   |
   | `DEV_USER`       | `ALLOWED_USERS` に含めた開発用ログイン名を1つ指定。ループバックでのみ使う                                                         |
   | `APP_ORIGIN`     | ビルド済み画面は `http://127.0.0.1:3000`、Viteは `http://127.0.0.1:5173`。末尾の `/` は付けない                                   |
   | `PORT`           | `3000`。Viteの `/api` はバックエンドの3000番に転送する                                                                            |

2. 依存関係を導入します。Composeを使う場合はDBを起動し、接続先を確認します。

   ```sh
   pnpm install --frozen-lockfile
   # Docker ComposeのDBを使う場合
   docker compose up -d --wait db
   ```

3. 開発用DBに移行を適用し、アプリをビルドして実APIを起動します。

   ```sh
   pnpm --filter @photo-server/backend migrate
   pnpm build
   pnpm --filter @photo-server/backend start
   ```

4. ビルド済み画面は3000番を開きます。Viteの場合は別ターミナルで `pnpm --filter @photo-server/frontend dev` を実行し、5173番を開きます。Viteが別のポートを選んだ場合は、5173番を空けて起動し直します。

モードを切り替えたときは `APP_ORIGIN` を設定し直し、バックエンドを再起動します。通常の画面とViteは実APIを使います。Compose版アプリのDB接続先と写真保存先は `db` と `/data/photos` です。

## 検証

前提として、依存関係を導入し、バックエンドのテストに破棄可能な専用DBを用意します。実APIのE2Eにも専用DB・専用写真ディレクトリを用意します。

ブラウザーテストの前に、既定の `/usr/bin/chromium` が実行できることを確認します。別の環境では [CIと同じChromium](../.github/workflows/dod-check.yml) を使い、次の順で準備します。

1. `pnpm --filter @photo-server/frontend exec playwright install --with-deps chromium` でCIと同じChromiumを用意します。
2. 次のコマンドで実行ファイルのパスを確認し、テストを実行するシェルの `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` に設定します。

   ```sh
   pnpm --filter @photo-server/frontend exec node --input-type=module -e "import { chromium } from '@playwright/test'; console.log(chromium.executablePath())"
   ```

Chromiumの準備後、対象の検証を実行します。

1. 現在のシェルで `TEST_DATABASE_URL` にテスト専用DBの接続URLを設定します。設定後、接続先とDDL権限を確認してから `pnpm dod-check` を実行します。
2. レビュー資料を確認する場合は `pnpm build:review` と `pnpm check:review` を実行します。
3. StorybookのPC・iPhone向け操作を確認する場合は `pnpm test:ui` を実行します。
4. 実APIのE2Eは、専用環境で上記の「ビルド済み画面」の設定と手順に従って起動し、`pnpm --filter @photo-server/frontend test:app` を実行します。

Vitestのcoverageしきい値は行・文・関数80%、分岐70%です。実APIのE2EではJPEGフィクスチャを使い、再読込、アルバム、お気に入り、元画像の一致、ゴミ箱・復元、検索欄の非表示を確認します。

iOS Safari実機、実際のTailscale通信、本番バックアップ復元は別途検証が必要です。

## Storybook・契約

前提として、リポジトリのルートで `pnpm install --frozen-lockfile` を実行します。Storybookの操作にはDBや実APIの起動は不要です。

1. `pnpm storybook` を実行し、6006番で操作プレビューを開きます。

   | 画面           | Story                                                            | 表示サイズ |
   | -------------- | ---------------------------------------------------------------- | ---------- |
   | スマートフォン | [iPhone 16で操作する](../apps/frontend/src/IPhone16.stories.tsx) | 393×852    |
   | PC             | [PCで操作する](../apps/frontend/src/Desktop.stories.tsx)         | 1440×960   |

2. 型と静的ビルドを確認する場合は、`pnpm storybook:typecheck`、`pnpm build-storybook` の順で実行します。
3. [OpenAPI](../api/openapi.yaml)を変更した場合は `pnpm generate:ui-api` で型・クライアント・MSWルートを再生成し、意図した生成差分か確認します。再生成済みの版では再実行しても差分が出ないことを確認します。

PCプレビューはPC幅のまま画面に合わせて縮小します。両プレビューで写真、詳細、アルバム、アップロード、複数選択、お気に入り、ゴミ箱、外観設定を操作できます。写真は架空のフィクスチャです。外観の選択は同一オリジンのブラウザー内に保存します。

[仕様管理](specification-management.md)で仕様の参照先、[レビュー用Pages](review-pages.md)で静的資料の公開範囲を確認できます。設計は[システム設計](architecture.md)と[DB設計](database-design.md)、運用は[運用手順](operations.md)、開発の進め方は[開発フロー](workflow.md)を参照してください。

## DB移行の検証（Issue #21）

起動時にも `migrate` と同じ履歴付きSQLを適用し、失敗時はHTTPを待ち受けません。参照用のschema.sqlを直接流す方法は使いません。`src/migrations` の適用済みSQLを編集せず、新たな変更は新しい版を追加します。移行SQLはLF改行で管理します。

migrations.test.tsは `TEST_DATABASE_URL` の専用DB内にランダム名のスキーマを作成・削除して、新規／旧DBの移行、排他、再実行、途中失敗、履歴検証と参照DDLとの一致を確認します。テスト用DBの利用者にはスキーマ作成権限が必要です。通常の結合テストはphoto_albums・photos・albumsをTRUNCATEするため、必ず破棄可能なDBを指定してください。実API E2E・復元の結果は[検証記録](issue-21-validation.md)を参照してください。

## 48MPの検証（Issue #35）

通常配布のsharpを使う。HEIC専用のシステムライブラリ、C++ビルド、HEIF_INSPECTORの設定は不要。通常の`pnpm install`・Docker buildで構築できる。

アップロード検証は合成画像を、検証専用のアプリ・DB・写真ディレクトリに書き込みます。本番へは向けません。リポジトリのルートで実行します。

| 検証                       | 既定の接続先                                                       |
| -------------------------- | ------------------------------------------------------------------ |
| アップロード検証スクリプト | `http://127.0.0.1:34020`。 `UPLOAD_TEST_URL` で変更可能            |
| 実APIのE2E（`test:app`）   | `http://127.0.0.1:3000`。Chromiumは[検証](#検証)の前提に従って準備 |

ローカルでNode.jsを直接起動してアップロードを検証する場合は、次の順で進めます。

1. [Node.jsの直接起動](#nodejsで直接起動する開発環境)に従い、ビルド済み画面の設定で専用アプリを起動します。`APP_ORIGIN=http://127.0.0.1:3000` と、`ALLOWED_USERS` に含まれる `DEV_USER` を設定します。スクリプトは接続URLのオリジンを送信し、Tailscaleの利用者ヘッダーは付けません。
2. `http://127.0.0.1:3000/api/me` を開き、専用アプリが開発用利用者を返すことを確認します。スクリプトを実行するシェルで次の設定を行います。

   | シェル     | 接続先の設定例                                   |
   | ---------- | ------------------------------------------------ |
   | Bash       | `export UPLOAD_TEST_URL=http://127.0.0.1:3000`   |
   | PowerShell | `$env:UPLOAD_TEST_URL = 'http://127.0.0.1:3000'` |

3. `node apps/backend/scripts/check-upload.mjs` を実行します。成功後、同じDBと写真ディレクトリを使う専用アプリだけを再起動します。
4. アプリが応答することを確認し、同じチェックアウトとURLで `node apps/backend/scripts/check-upload.mjs --verify-restart` を実行します。初回に出力された `work/upload-persistence.json` を使います。
5. 実APIのブラウザー操作を確認する場合は、[検証](#検証)に従って `test:app` を実行します。

34020番の専用環境で検証する場合は、[CIのuploadジョブ](../.github/workflows/dod-check.yml)の起動・再起動と[Issue #35の検証結果](issue-35-review.md#検証結果)を参照してください。CIではホストの34020番をコンテナの3000番へ転送し、`APP_ORIGIN` も34020番に合わせています。

PC/スマートフォンの48MP操作も通常の`test:app`へ統合した。Dockerのuploadジョブでは1GiB上限を確認し、48MP JPEG/PNG/WebP、60MP/50MiB境界、HEIC/HEIFの拒否、元バイト一致、過負荷と復帰、再起動保持を試験する。rootless Dockerでcgroupが使えない場合は強制上限下の検証をCIへ委ね、成功と推測しない。

## 写真の一括ゴミ箱移動（Issue #26）

`TEST_DATABASE_URL`の専用DBで実行する既存の結合テストに、一括移動の1/100枚境界、途中失敗の全件ロールバック、入力・認証・冪等性、所属／一括追加／削除／復元とのロック競合を含む。テスト専用トリガーを作成・削除するため、破棄可能DBのDDL権限が必要。

通常の`pnpm --filter @photo-server/frontend test:app`でPC・スマートフォンの一括移動・確認とキャンセル・応答喪失後の再送・枚数／表紙・単一復元・再取得のみの再試行を確認する。実装と検証結果は[Issue #26検証記録](issue-26-validation.md)を参照。

## アルバムの削除（Issue #51）

`integration.test.ts`にアルバム削除の入力・認証／CSRF・名前の完全一致・文字数境界・写真と他所属の保持・不存在の204・途中障害の全件取り消し・所属編集とのロック待ち・同時削除／再作成・ゴミ箱／復元との競合を追加した。テスト専用トリガーを使うため、従来どおり破棄可能な専用DBだけを使用する。

通常の`pnpm --filter @photo-server/frontend test:app`は、PC・スマートフォンで削除確認／キャンセル・写真保持・空アルバム・実削除後の応答喪失・現在の結果確認・削除失敗時の再確認・再取得だけの再試行を検証する。専用アプリのプロセスを再起動する保持検証を含む結果は[Issue #51検証記録](issue-51-validation.md)を参照。
