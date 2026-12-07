# 初回セットアップ

新しいサーバーにDocker Composeでアプリを導入し、2人の端末から写真を使えることを確認します。

## 前提条件

- サーバー用PC、2人分のTailscaleアカウント、各利用端末を用意します。
- 既存データがある場合は、新規導入を続けず[DB変更・サーバー移行の手順](migration-runbook.md)へ進みます。
- 本番利用を始める前に、[本番開始の条件](operations.md#本番開始の条件)を満たします。

| ホスト               | Dockerとシェル                                                   | 検証状況                                    |
| -------------------- | ---------------------------------------------------------------- | ------------------------------------------- |
| Windows              | Docker Desktop、WSL 2、Linuxコンテナ、PowerShell                 | Windows実機は未確認                         |
| Raspberry Pi / ARM64 | 64bit Ubuntu（例：Ubuntu Server 24.04 LTS）、Docker Engine、Bash | ARM64実機でのビルド・起動・写真操作は未確認 |

基準版の文書には、Linux x86_64でのビルド・認証・写真保存・コンテナ再作成後の保持を確認した記録があります。実際のTailscale通信とバックアップ復元は別途確認が必要です。

## 1. Dockerとソースを準備する

1. ホストに合うDockerを用意します。

   | ホスト  | 準備                                                                                                                                                                                                            |
   | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Windows | [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/)を起動し、Settings → Generalで **Use the WSL 2 based engine** を有効にします。Linuxコンテナを使います。                         |
   | Ubuntu  | `uname -m`が`aarch64`、`dpkg --print-architecture`が`arm64`であることを確認します。[Docker公式のUbuntu向け手順](https://docs.docker.com/engine/install/ubuntu/)でDocker EngineとComposeプラグインを導入します。 |

2. Ubuntuでは、rootful Dockerを起動してComposeを確認します。以降、UbuntuのDockerコマンドには`sudo`を付けます。

   ```sh
   sudo systemctl enable --now docker
   sudo docker compose version
   ```

3. Gitを用意し、リポジトリを取得します。取得済みの場合は既存のフォルダーに移動します。以降のComposeコマンドは`compose.yaml`と`Dockerfile`があるフォルダーで実行します。

   ```sh
   git clone https://github.com/Murata-11/photo-server.git
   cd photo-server
   ```

アプリは導入先でビルドします。ホストへのNode.js・pnpmの導入は不要です。

## 2. Tailscale を設定する

1. ホストにTailscaleを入れます。[Windows向け](https://tailscale.com/download/windows)または[Linux向け](https://tailscale.com/download/linux)の案内を参照します。
2. ホストをTailnetへ参加させます。

   | ホスト  | 参加方法                                                                                      |
   | ------- | --------------------------------------------------------------------------------------------- |
   | Windows | Tailscaleアプリを開き、ログインします。                                                       |
   | Ubuntu  | `sudo systemctl enable --now tailscaled`を実行し、続けて`sudo tailscale up`でログインします。 |

3. [Tailscale管理画面のUsers](https://login.tailscale.com/admin/users)からもう1人を同じTailnetへ招待します。利用端末にもTailscaleを入れ、各自のアカウントでログインします。
4. 管理画面のMachinesで接続を確認します。利用者には、ユーザーに所属する端末を使ってもらいます。タグ付き端末はServe経由の利用者認証に使えません。
5. ホストでServeを有効にし、表示されたHTTPS URLを控えます。初回に設定用URLが表示されたら、そのURLでServe / HTTPSを有効にして再実行します。

   | ホスト             | コマンド                                                                               |
   | ------------------ | -------------------------------------------------------------------------------------- |
   | Windows PowerShell | `tailscale serve --bg http://127.0.0.1:3000`（権限を求められた場合は管理者として実行） |
   | Ubuntu Bash        | `sudo tailscale serve --bg http://127.0.0.1:3000`                                      |

6. `tailscale serve status`で転送先を確認します。Tailnetにアクセス制御がある場合は、各利用端末からホストのTCP 443への接続を許可します。
7. 管理画面のUsersで、許可する2人のログイン名を確認します。このログイン名を次の`ALLOWED_USERS`に使います。

Composeはアプリの3000番とDBの5432番をホストのループバックに公開します。FunnelやLAN・インターネットへの直接公開は使いません。ホスト上のプロセスとDockerを操作できる利用者を信頼する構成です。

## 3. 写真保存先と設定を準備する

1. 写真保存先を作成します。Ubuntuのコマンドは新規の専用フォルダーを用意する例です。コンテナの`node`ユーザー（UID / GID 1000）に書き込み権限が必要です。既存の共有フォルダー全体の所有者を再帰的に変更しないでください。

   | ホスト  | 作成コマンドの例                                                   | `PHOTO_STORAGE_PATH` の例  |
   | ------- | ------------------------------------------------------------------ | -------------------------- |
   | Windows | `New-Item -ItemType Directory -Force "D:/Photos/photo-server"`     | `D:/Photos/photo-server`   |
   | Ubuntu  | `sudo install -d -o 1000 -g 1000 -m 0750 /srv/photo-server/photos` | `/srv/photo-server/photos` |

2. `.env`がない場合だけ、`.env.example`をコピーします。既存の`.env`はそのまま開いて設定を確認します。

   | ホスト  | 初回コピー                                   | 編集           |
   | ------- | -------------------------------------------- | -------------- |
   | Windows | `Copy-Item .env.example .env`                | `notepad .env` |
   | Ubuntu  | `cp .env.example .env`の後、`chmod 600 .env` | `nano .env`    |

3. 次の値を設定して保存します。`.env`に入れた秘密値はGitや作業記録へ追加しません。

   | 項目                           | 設定値                                                                       |
   | ------------------------------ | ---------------------------------------------------------------------------- |
   | `POSTGRES_PASSWORD`            | 新しいDB用の長くランダムなパスワード                                         |
   | `POSTGRES_PASSWORD_URLENCODED` | 同じパスワードをURLエンコードした値。例として `@` は `%40`                   |
   | `PHOTO_STORAGE_PATH`           | 作成済みの写真保存先。Windowsは `/` 区切りを使い、空白を含む値は引用符で囲む |
   | `APP_ORIGIN`                   | ServeのHTTPS URL。末尾の `/` やパスを含めない                                |
   | `ALLOWED_USERS`                | 2人のTailscaleログイン名をカンマ区切りで指定                                 |
   | `DEV_USER`                     | 通常利用では未設定。設定済みなら削除                                         |

相対パスは`compose.yaml`のあるフォルダーを基準にします。既定例の`./work/photo-data`を使う場合も先に作成します。Composeでは`.env`の`DATABASE_URL`・`PHOTO_DATA_DIR`・`PORT`をアプリに渡しません。これらは[Node.js直接起動](development.md#nodejsで直接起動する開発環境)の設定です。

## 4. 起動して2人の端末で確認する

1. アプリとDBをビルド・起動し、状態を確認します。

   | ホスト  | 起動                                       | 状態確認                 |
   | ------- | ------------------------------------------ | ------------------------ |
   | Windows | `docker compose up -d --build --wait`      | `docker compose ps`      |
   | Ubuntu  | `sudo docker compose up -d --build --wait` | `sudo docker compose ps` |

2. `app`と`db`が両方`healthy`になることを確認します。Ubuntuでは`sudo docker compose exec app sh -c 'id && test -w /data/photos'`で書き込み権限も確認します。
3. 2人が各自の端末でTailscaleに接続し、ブラウザーで`APP_ORIGIN`を開きます。両端末で認証に成功し、写真一覧を開けることを確認します。Composeの`healthy`はサービスの状態であり、実端末の認証と一覧表示はこの手順で確認します。
4. 未許可の利用者と、ホストからの`http://127.0.0.1:3000`への直接接続が拒否されることを確認します。
5. 上の確認がすべて成功したら、1人がテスト用写真を追加します。もう1人が表示・ダウンロードできることを確認します。

起動時はDBの準備を待ち、履歴付きDB移行が成功してからアプリが通信を受け付けます。起動・接続に失敗した場合は[障害対応](operations.md#障害対応)を参照してください。
