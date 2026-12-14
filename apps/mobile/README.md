# ひより・開発用モバイル試作

このワークスペースは、Webと同じOpenAPI由来の読み取りクライアントで、開発環境の利用者と合成写真を表示する試験用です。配布アプリではありません。

## 手元での再現

Node.js 24、pnpm 10.34.9 を使用。コマンドはリポジトリのルートで実行します。

    pnpm install --frozen-lockfile
    pnpm --filter @photo-server/mobile typecheck
    pnpm --filter @photo-server/mobile test:coverage
    pnpm --filter @photo-server/mobile build

build はAndroid・iOS向けにHermesのバンドルを書き出します。APK・IPAの作成、実機試験、配布は含みません。開発クライアントでは pnpm --filter @photo-server/mobile start を使います。接続先を渡さなければ通信しません。

接続先は、開発モードで明示された 127.0.0.1 の HTTP オリジンだけを受け付けます。Androidエミュレーターからは、検証用APIの一つのポートを専用ADBの reverse でつなぎます。API・DBには合成写真だけを使用します。正規のTailscale接続、実利用者の認証、配布は別途検証します。

## home-pcでAndroidの開発用APKを動かす

JDK 17、Android SDK（platform 37、build-tools 37.0.0、NDK 27.1.12297006、CMake 3.30.5）とx86_64のAndroidエミュレーターを使用します。WindowsではAndroidのC++ビルドがパス長制限に達するため、ユーザーのホーム直下などの短いパスにクリーンな作業コピーを用意します。依存の実体を短いパス（`.v`）に置き、ロックは固定したまま復元します。生成される `android/` やAPKはコミット・配布しません。

Windows PowerShellで、作業コピーのルートから実行します。

```powershell
pnpm install --frozen-lockfile --virtual-store-dir=.v --config.virtual-store-dir-max-length=40
Set-Location apps/mobile
pnpm exec expo prebuild --platform android --no-install
Set-Location android
.\gradlew.bat ':app:assembleDebug' '-PreactNativeArchitectures=x86_64' '-Pandroid.cmakeVersion=3.30.5' '-Pexpo.android.cmakeObjectPathMax=200' '--max-workers=2'
Set-Location ../../..
```

- APKは `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` に生成されます。専用のエミュレーターを選び、ADBの `-s` でシリアルを指定してインストールします。他の端末は操作しません。
- 既存のローカル開発手順で使い捨てDBとAPIを起動します。APIの待ち受けはループバックに限定し、本番サーバーや写真には接続しません。Windowsからも同じポートでAPIが応答することを確認します。
- PowerShellで `EXPO_PUBLIC_HIYORI_READ_ORIGIN` に `http://127.0.0.1:<APIポート>` を設定し、`pnpm --filter @photo-server/mobile start --port <Metroポート>` でMetroを起動します。エミュレーターからは `adb -s <シリアル> reverse tcp:<ポート> tcp:<ポート>` で、Metro用とAPI用の2ポートだけを転送します。
- 開発クライアントを起動し、Metro URLに `http://127.0.0.1:<Metroポート>` を指定します。「写真を取得」で空の表示を確認し、通常のローカル開発手順で合成写真を1枚追加して、取得とサムネイル表示を確認します。API用の転送だけを一時解除して失敗表示を確認し、戻して再取得します。
- 終了後はこの検証で追加した転送を外し、Metro、ローカルAPI、使い捨てDBを停止します。iOS向けはHermesバンドル生成だけで、ネイティブビルド、署名と実機検証は含みません。

## 依存とDockerの境界

WebのReact/React DOMは19.3.1、モバイル側は19.3.0とし、Expoに合うReact Native 0.88.2に固定しています。@react-native/metro-config はReact Native CLIのpeerを新しい版に解決しないための固定で、MetroはExpoの既定設定を使います。

モバイルは既存WebのReactや起動処理を共有しません。共有するのは読取クライアントと生成型だけです。サーバーのDockerfileにはモバイルを追加しません。
