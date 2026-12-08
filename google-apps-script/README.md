# My Fish Jobs — Google Apps Script

Sheet: [My Fish Jobs](https://docs.google.com/spreadsheets/d/1PqpcNo_Qfs6FIpvV_ChzLrKUaj0g-rnQbOe7hZttiR8/edit)

## Web App

- Project: **My Fish Jobs API**
- Access: Anyone
- URL (copy vào `js/jobs-remote.js` nếu deploy lại):

```
https://script.google.com/macros/s/AKfycbyLrk13zPUbTpTdhO3Ath1zBypRfH_zHdMNSKYah2ONSGIwWHvoc9IMUKtQMv8QKU_b0g/exec
```

`GET` → JSON `{ ok, updatedAt, jobs: [...] }`

## Sheet tab `Jobs`

Headers: `id type reward title story prompt mode choice1 choice2 choice3 choice4 answer answers`

Trong Sheets: menu **My Fish** → Seed / Ensure setup (sau khi reload sheet để `onOpen` chạy).

## Deploy lại

1. Sửa `Code.gs` trong Apps Script editor  
2. Deploy → Manage deployments → Edit → New version → Deploy  
3. Nếu URL đổi, cập nhật `APPS_SCRIPT_URL` trong `js/jobs-remote.js`
