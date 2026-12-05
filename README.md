# Đường thẳng phân loại – Máy phân loại xoài

Học liệu 2 (bổ trợ) cho KHBD Toán 10 – Bài 3: Bất phương trình bậc nhất hai ẩn (Kết nối tri thức).
Người soạn: Nguyễn Vĩnh Long Vinh. Phiên bản 0.1 – bản thử nghiệm, chưa được nhà trường rà soát.

**Trang trực tuyến:** https://v-theemptybox.github.io/duong-thang-phan-loai/
(chế độ giáo viên: https://v-theemptybox.github.io/duong-thang-phan-loai/?gv=1)

Học sinh kéo đường thẳng bờ (hoặc sửa a, b, c, chọn dấu ≥ / >) và thấy ngay máy xếp đúng/sai bao nhiêu quả.
Trang tĩnh gồm 4 tệp (HTML/CSS/JS thuần): không thư viện, không đăng nhập, không gửi dữ liệu đi đâu.

## Chạy ngoại tuyến

- Mở thẳng `index.html` bằng trình duyệt (chạy được cả khi không có mạng). Bốn tệp `index.html`, `style.css`, `core.js`, `app.js` phải nằm cùng một thư mục.
- Hoặc chạy máy chủ cục bộ rồi mở http://localhost:5173:

```bash
npm start                      # cần Node.js và Python 3
python -m http.server 5173     # chỉ cần Python 3 (Windows: python hoặc py; macOS/Linux: python3)
```

Chế độ giáo viên: thêm `?gv=1` vào đường dẫn (nút đáp án câu 5, thử thách trung điểm K5–B4).

## Kiểm thử

```bash
npm test             # 10 kiểm thử: tỉ lệ, điểm trên bờ, phản hồi… khớp đáp án Phiếu học tập số 2
```

## Cấu trúc

| Tệp | Vai trò |
|---|---|
| `index.html` | Bố cục trang |
| `style.css` | Giao diện |
| `core.js` | Dữ liệu và phần tính toán (dùng chung trình duyệt + Node) |
| `app.js` | Vẽ SVG, kéo thả, bảng điều khiển |
| `tests/core.test.js` | Kiểm thử tự động |

Triển khai: trang tĩnh trên GitHub Pages (nhánh `main`, thư mục gốc), không cần bước build.
