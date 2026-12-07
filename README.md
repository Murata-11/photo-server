# photo-server

photo-server は、Tailscale 経由で使う2人専用の写真共有アプリです。PCやスマートフォンから写真の追加・閲覧・ダウンロードができ、アルバム、お気に入り、ゴミ箱と復元を使えます。

JPEG・PNG・WebPの静止画像を、1枚50MiB・6,000万画素まで追加できます。元ファイルを保存し、閲覧用JPEGを生成します。HEIC/HEIFは新規アップロードに対応していません。詳細は[製品仕様](docs/product.md)を参照してください。

## 目的別の案内

| 目的                                       | 読む文書                                                                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 初めて使う                                 | [初回セットアップ](docs/setup.md)（Windows / Ubuntu）                                                                                      |
| 止める・再開する・更新する・接続を調べる   | [運用手順](docs/operations.md)                                                                                                             |
| バックアップ・復元・サーバー移行を準備する | [DB変更・サーバー移行の手順](docs/migration-runbook.md)                                                                                    |
| 開発環境を起動する・テストする             | [開発・検証](docs/development.md)、[dod-check](docs/dod-check.md)                                                                          |
| 仕様と設計を確認する                       | [製品仕様](docs/product.md)、[設計](docs/architecture.md)、[DB設計](docs/database-design.md)、[仕様管理](docs/specification-management.md) |
| 開発時の役割・承認・レビュー方法を確認する | [開発の合意事項](CONTRACT.md)、[開発フロー](docs/workflow.md)、[レビュー用Pages](docs/review-pages.md)                                     |
| 設計判断や過去の検証結果を調べる           | [過去のレビュー・検証記録](docs/history.md)                                                                                                |

## 1. 構成

利用者はTailnet内のHTTPS URLに接続します。Tailscale Serveがサーバー内のアプリに転送し、アプリがDBと写真フォルダーを使います。

```text
利用者2人のPC・スマートフォン
  │ HTTPS（Tailnet）
  ▼
Tailscale Serve
  │ http://127.0.0.1:3000
  ▼
app（Hono API・React画面）
  ├─ db:5432 → PostgreSQL → photo-db volume
  └─ /data/photos → ホストの写真フォルダー
```

WindowsではDocker Desktop、UbuntuではDocker Engineを使います。詳しくは[システム設計](docs/architecture.md)と[Docker Desktopの判断記録](docs/decisions/0004-docker-desktop.md)を参照してください。

## 以前のREADMEからの案内

<a name="2-tailscale-の設定"></a>
<a name="2-1-windowsと利用端末を同じtailnetへ参加させる"></a>
<a name="2-2-windowsでserveを有効にしurlを確認する"></a>
<a name="2-3-許可する2人を決める"></a>

- [Tailscaleの設定](docs/setup.md#2-tailscale-を設定する)

<a name="3-windows-のデプロイ手順"></a>
<a name="3-1-docker-desktopとソースを準備する"></a>
<a name="3-2-envを設定する"></a>
<a name="3-3-ビルドして起動する"></a>
<a name="3-4-2人の端末から確認する"></a>
<a name="4-ubuntu-のデプロイ手順raspberry-pi--arm64"></a>
<a name="4-1-docker-engineとソースを準備する"></a>
<a name="4-2-ubuntuでtailscale-serveを設定する"></a>
<a name="4-3-写真保存先とenvを準備する"></a>
<a name="4-4-ビルド起動動作確認"></a>

- [Windows・Ubuntuのデプロイ手順](docs/setup.md)

<a name="更新停止再開"></a>
<a name="うまく接続できないとき"></a>
<a name="更新停止再開とトラブルシューティング"></a>

- [停止・再開・更新](docs/operations.md#停止再開設定反映)・[障害の切り分け](docs/operations.md#障害対応)
