# Discord Bot 峰會報名 Apps Script

這是一個獨立的 Google Apps Script Web App sink。它只會使用寫死的 Spreadsheet ID `1ebE_1cZa2nqcdPwrFq_60wmElO1GDNtoG8zFPciqHFo` 與分頁 `峰會報名`，不會依照 request 內任何 ID 開啟其他試算表，也不會修改既有分頁、權限或既有資料。

## 初始化（專案負責人一次性執行）

1. 開啟 [script.google.com](https://script.google.com/)，建立獨立專案，把 `apps-script/Code.gs` 全文貼入。
2. 以專案負責人身份在編輯器執行 `setupSummitRegistration`，完成 Google 授權。可先不設定 `FUMO_SUMMIT_SECRET`；setup 會建立唯一的新分頁並寫入精確表頭。若分頁仍是舊版精確表頭，setup 只會在 `峰會報名` 最右側新增「是否需要引導」欄，不重寫既有報名列，也不碰其他分頁；未知或不符的表頭會拒絕修改。所有欄位設為純文字格式。
3. 在 **Project Settings → Script properties** 新增 `FUMO_SUMMIT_SECRET`，值使用隨機、至少 32 字元的 shared secret。不要把 secret 放 Git、Bot log、Discord 訊息或文件。`doPost` 會拒絕未設定或少於 32 字元的 configured secret，即使 request 內的值完全相同也一樣。
4. 只有 setup 成功且兩端已設定相同、至少 32 字元的密鑰後，才可啟用報名功能。未完成 setup 時，已授權的 Web App 請求會回 `not_initialized`，不會自行建立分頁。若分頁後來被刪除或表頭被改動，請修復後再重新檢查，不要在 runtime 放寬保護。

## Web App 部署與更新

在 **Deploy → New deployment → Web app** 建立部署；也可以先部署但尚未設定金鑰，此時所有寫入請求都會回 `unauthorized`，功能尚未啟用。啟用前必須在 Script Properties 與 Bot 設定相同的隨機 `FUMO_SUMMIT_SECRET`，長度至少 32 字元。Execute as 選專案負責人，Who has access 依 Bot 能連線的最小範圍設定（通常需讓匿名 Web App request 可到達，因為 Bot 使用 shared secret，而非 Google 登入）。部署後只把 `/exec` URL 放入 Bot 的既有 secret/config 管理流程。

修改 `Code.gs` 後，先執行 `setupSummitRegistration`（更新既有版本時會安全補上新欄），再建立新版本並在 **Deploy → Manage deployments → Edit** 將同一個 deployment 指向新版本；不要另建多個 URL。每次更新後以測試 request 驗證 `duplicate` 行為與錯誤回應，再讓 Bot 使用新版本。不要調整試算表既有權限。

Bot 需要 `FUMO_SUMMIT_APPS_SCRIPT_URL`（該 Web App 的 `/exec` URL）和 `FUMO_SUMMIT_SECRET`。Secret 至少 32 個字元，必須與 Apps Script 的 Script Property `FUMO_SUMMIT_SECRET` 完全相同。更新 Bot 檔案後，請在 Bot 執行環境確認這兩個變數並重新啟動 Bot。

## 報名失敗快速判斷

若 Bot 回覆 `報名服務設定無效` 或 `報名服務尚未設定`，請檢查 Bot 的 URL／環境變數是否存在；`unauthorized` 表示兩端密鑰不一致、未設定或短於 32 字元；`not_initialized` 表示尚未以專案負責人執行 setup；`invalid_request` 則表示請求欄位或專屬分頁表頭不符合目前版本。Apps Script 不會回傳內部例外或密鑰。若錯誤仍無法判斷，請提供 Bot 顯示的完整錯誤文字，不要提供任何密鑰。

## Bot HTTP 合約

POST JSON 必須完全使用以下外層結構（`action` 目前只接受 `register`）：

```json
{
  "secret": "由 Script Properties 配置的 shared secret",
  "action": "register",
  "registration": {
    "eventId": "event-2026",
    "eventTitle": "FUMO Offline Summit",
    "eventDate": "2026-12-20",
    "eventLocation": "Taipei",
    "guildId": "公開 Discord guild ID",
    "channelId": "公開 Discord channel ID",
    "messageId": "公開 Discord message ID",
    "userId": "公開 Discord user ID",
    "userTag": "公開 Discord user tag",
      "displayName": "公開顯示名",
      "country": "國家/組織",
      "submittedAt": "2026-12-01T12:00:00Z",
      "needsGuidance": "是"
  }
}
```

成功新增回 `{"ok":true,"duplicate":false}`；同一 `eventId + userId` 再送一次回 `{"ok":true,"duplicate":true}`，不新增第二列。錯誤只回固定非敏感代碼，例如 `unauthorized`、`invalid_action`、`not_initialized` 或 `invalid_request`，不回 exception、Spreadsheet ID、表內容或 secret。

欄位全部必須是非空字串並有長度上限；`needsGuidance` 僅接受 `是` 或 `否`，會寫入專屬分頁的「是否需要引導」欄。Discord Modal 以必填單選呈現這兩個答案。值開頭若是 `=`, `+`, `-`, `@`，程式會加前置單引號，避免公開試算表把 Discord 內容當成公式執行；分頁也固定為文字格式。LockService Script Lock 會序列化重複檢查與寫入。

## 隱私與威脅模型

試算表公開，因此只送公開 Discord 資料、公開顯示名與使用者主動提供的國家/組織。不要送電話、電子郵件、真實姓名、地址、付款資料、私訊內容或任何可推導真實身份的欄位。公開分頁仍可能被搜尋、複製或長期保存；Bot 與 Apps Script execution log 不得記錄完整 request 或 secret。若需要非公開資料，應另建受控儲存系統，不可把欄位加到這個公開分頁。

## 測試

在本目錄執行 `node --test tests/apps-script.test.js`。Bot 測試在 `bot/` 目錄執行 `npm test`。測試涵蓋建表與表頭、舊表安全增欄及保留既有列、必填引導答案與是／否驗證、重複/冪等、錯密碼、短於 32 字元的 configured secret、公式注入防護、不覆寫其他分頁、錯誤表頭及未 setup fail-closed。測試不連線真實 Google 帳號或試算表。
