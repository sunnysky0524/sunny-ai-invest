# Sunny AI 智慧投資 v1
純靜態、繁體中文、無付費 API、不下單。網站的 AI 名稱表示規則式分析，沒有外部 LLM。
## 本機
在專案目錄執行 `python3 -m http.server 8000 --directory site`，開啟 http://localhost:8000。
## GitHub Pages
1. 建立新的空白 GitHub repository：sunny-ai-invest（如使用免費 Pages，選 public；不要上傳私人投資紀錄）。
2. 將本專案全部檔案（包含 .github）上傳至 main 分支。
3. Settings → Pages → Source → GitHub Actions；確認 Actions 可執行。
4. Actions → Verify, refresh and publish TWSE dashboard → Run workflow。
5. 等待工作流程成功，確認 Pages 顯示實際網址。更新失敗時不部署新資料，保留原網站。
預設每週一至週五台灣 17:25 更新；假日不保證有新資料。GitHub 排程可能延遲或暫停。
## 資料
官方 TWSE OpenAPI 的 STOCK_DAY_ALL、BWIBBU_ALL，及 TWSE 個股日成交歷史頁。以 2330 收盤與成交股數交叉確認當日行情日期，歷史資料不足則保持空白。
初次更新回補 13 個常見上市標的最多 7 個月；其餘上市股逐日累積。只含有有效 OHLCV 的上市資料，尚未接上櫃、美股、基金、正式 ETF 分類、法人籌碼、財報營收、還原權息與成分股資料。ETF 區是初步代號篩選，並非正式分類。
## 測試
`node tests/engine.test.cjs`；`python3 -m unittest discover -s tests`。
測試中的數字皆為單元測試 fixtures，不進入公開行情。
未提供最新官方行情前，網站顯示空資料，不捏造金融數值。
持股記錄只存在 localStorage，使用者可匯出匯入。回測、投資推估非投資建議。

## V2：可解釋分析
新增 T86 官方同日法人淨買賣超、價量日K、KD/MACD、評分與覆蓋率、ETF 的未還原價格風險比較、資產市值配置、自選清單。評分權重：技術 40%、PE/PB 25%、同日法人籌碼 35%；資料覆蓋不足 65% 無總分，未按產業調整。無資料不顯示假值。ETF 仍使用初步代號篩選，正式分類、成分股重疊、費用、配息、NAV 及財報營收尚待驗證來源。未接上美股、上櫃或基金。
台灣工作日 17:25 與 19:45 更新，晚間反映法人報表可能的修訂；推送時使用已驗證行情，只補同日法人報表。測試包含 WebKit iPhone 模擬環境與 Chromium，並非實體 iPhone Safari。
