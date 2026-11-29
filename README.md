# Radio Drill

NATOフォネティック・モールス信号・航空無線用語の毎日ドリル。静的PWA（オフライン対応）、進捗は端末の localStorage に保存。

- 3デッキ: NATO（文字⇄単語、数字は ICAO 発音）、モールス（耳で聞く / 符号→文字 / 手打ち）、航空無線（用語⇄意味・復唱問題）
- 1日1セット（デフォルト10問、設定で変更）。復習 → 新規 → 先取り復習の順で3デッキを混ぜる
- 間隔反復: SM-2（`src/srs.js`）
- モールス音: Web Audio、WPM / Farnsworth 調整
- 読み上げ: speechSynthesis（任意）
- JSON の書き出し / 読み込み
- 複数端末の進捗同期: GitHub の非公開Gist（設定 → Gist同期）。カードごとに更新時刻が新しい方を採用してマージ。トークンは端末の localStorage のみ

## 開発

```
npm ci
npm run dev      # 開発サーバー
npm test         # ユニットテスト (vitest)
npm run build    # dist/ に静的ファイルを出力
```

`main` に push すると GitHub Actions が GitHub Pages にデプロイする（Settings → Pages → Source: GitHub Actions）。

## 出典

航空無線の解説は ICAO Doc 9432 / FAA AIM などを参考にした自作の要約。詳細はアプリ内「設定 → 出典・クレジット」。
