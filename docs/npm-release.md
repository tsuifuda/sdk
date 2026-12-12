# npmベータ版の公開手順

**mainへのプッシュやGitタグのプッシュだけでは、npmに公開されません。**

1. リリースする版を `main` に取り込み、そのコミットに `v0.2.0-beta.1` のようなタグを付けてGitHubへ送ります。タグから読み取った `package.json` の版番号はタグと一致させます。
2. GitHubの **Actions → Publish npm beta → Run workflow** でブランチに `main`、`tag` に既存のタグを指定します。初回は `publish` を空欄のまま実行し、検証だけ通ることを確認します。
3. 同じタグで `publish` にチェックを入れて実行すると、タグのSDKテスト・梱包内容・別プロジェクトへのインストール検証がすべて成功した場合だけ、検証したファイルをnpmの `beta` タグで一般公開します。通常版の `latest` はこのワークフローでは操作しません。

ワークフローはタグのコミットが `origin/main` の履歴にあるかを検証し、`git archive` で取り出した内容だけを検査・梱包します。成果物のSHA-256を公開直前にも確認します。失敗した実行では公開ジョブに進みません。公開ジョブだけにOIDC権限を付与し、長期トークンは設定しないでください。

## 一度だけ設定する

- GitHubの **Settings → Environments** で `npm-release` を用意し、デプロイ可能なブランチを `main` に限定します。必要なら追加の承認者を設定します。
- npmの対象パッケージで [Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) を設定します。Organizationは `tsuifuda`、Repositoryは `sdk`、Workflow filenameは `publish-npm-beta.yml`、Environmentは `npm-release`。直接公開（`npm publish`）を許可します。まだ対象パッケージの設定画面がない初回は、npm側の初回公開手順を先に確認してください。
- GitHub Actionsやnpmの設定を変えた場合も、最初は `publish` をオフにして検証だけ実行します。
