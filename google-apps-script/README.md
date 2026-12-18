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

Các `type` đang dùng: `math` (+15), `vietnamese` (+18), `science` (+18), `quiz` (+18), `translate` (+20).

Dữ liệu câu hỏi chỉ nằm trong Google Sheet. `Code.gs` không chứa câu hỏi: `doGet` đọc tab `Jobs` mỗi lần game gọi, nên sửa Sheet là game thấy (cache trình duyệt 6 giờ).

Trong Sheets: menu **My Fish** → **Đảm bảo header + tab Jobs** (sau khi reload sheet để `onOpen` chạy) tạo tab `Jobs` và dòng tiêu đề nếu chưa có.

### Thêm câu mới

Thêm dòng mới ở cuối tab `Jobs`. Có thể dán từ [`docs/jobs-sheet.tsv`](../docs/jobs-sheet.tsv) (bản sao lưu 120 câu, dòng đầu là tiêu đề). Nếu dùng sheet mới hoàn toàn: tạo tab bằng menu trên rồi dán toàn bộ các dòng dữ liệu (bỏ dòng tiêu đề) vào ô A2.

## Deploy lại

1. Sửa `Code.gs` trong Apps Script editor  
2. Deploy → Manage deployments → Edit → New version → Deploy  
3. Nếu URL đổi, cập nhật `APPS_SCRIPT_URL` trong `js/jobs-remote.js`
