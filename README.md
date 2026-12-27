# アニメ視聴記録

見たアニメの開始日・終了日・話数・評価を記録し、年別・月別・ジャンル別に振り返るページです。

https://koyakaneko88-source.github.io/anime-log/

- 記録とAnnictのアクセストークンは、開いたブラウザの中だけに保存されます。このリポジトリには入りません。
- 拡張機能 d-Record でAnnictに送られた記録を、ページを開いた時に自動で取り込みます。

## 開発

- `index.html` 画面、`logic.js` 集計・CSV・Annictの取り込み
- `main` に入れた内容がそのまま公開されます。`logic.js` を変えたら、`index.html` の `logic.js?v=` の番号も上げてください（古いキャッシュと混ざるのを防ぐため）。
- テスト: `node --test logic.test.js`、画面は `node e2e/basic.js` と `node e2e/annict.js`（Playwrightが必要）
