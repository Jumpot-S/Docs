# Docs

รวมเว็บแอปจัดทำเอกสาร — แยกงานละ 1 โฟลเดอร์ แต่ละโฟลเดอร์เปิดใช้งาน/ติดตั้งเป็นแอป (PWA) บน PC และมือถือได้อิสระ

| โฟลเดอร์ | งาน | เปิดใช้งาน (GitHub Pages) |
|---|---|---|
| [`land-lease/`](land-lease/) | สัญญาเช่าที่ดิน แบบปีต่อปี · ลงนามออนไลน์ · พิมพ์ PDF | `/land-lease/` |

## แนวทางเพิ่มงานใหม่

```
<ชื่องาน>/
├── index.html
├── manifest.webmanifest
├── sw.js
├── css/
├── js/
├── icons/
└── README.md
```

เปิด GitHub Pages: **Settings → Pages → Deploy from a branch → `main` / `(root)`**
