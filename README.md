# Triplet Island

Portfolio 3D của Tran Thanh Tam, nơi bạn lái chiếc **Porsche 911 GT3 số 95** quanh đảo để khám phá. Chờ đèn xuất phát tắt, chạy dọc đường ven biển rồi ghé ba trạm **Giới thiệu**, **Dự án** và **Kết nối**.

[**Lên đảo**](https://tam.sikido.com/)

## Có gì trên đảo?

- **Đường ven biển** nối Nhà Hồng, sân drift, vườn hoa và cối xay gió. Bạn có thể tự lái hoặc chọn điểm đến trên bản đồ.
- **Gara** cho phép xoay và phóng to chiếc GT3 để ngắm bộ tem đỏ vàng, mâm xe và đèn hậu.
- **Đồng hồ lái** hiển thị tốc độ, số đang gài và vòng tua. Tiếng máy thay đổi theo chân ga, bên cạnh tiếng sóng và âm thanh thời tiết.
- **Ngày, đêm, mây và mưa** thay đổi không khí trên đảo. Trong **Cài đặt**, bạn có thể chỉnh chất lượng đồ họa, bật tắt âm thanh hoặc đưa xe về vạch xuất phát.

## Cách lái

Chọn **Bắt đầu lái** sau màn hình xuất phát. Trên điện thoại, chạm **Chạm để nghe máy** ở màn hình tải nếu muốn bật tiếng máy.

| Thao tác | Máy tính | Điện thoại |
| --- | --- | --- |
| Tăng tốc | `W` hoặc `↑` | Kéo một ngón lên |
| Phanh rồi lùi | `S` hoặc `↓` | Kéo một ngón xuống |
| Đánh lái | `A` / `D` hoặc `←` / `→` | Kéo ngón tay sang trái hoặc phải |
| Xem xe trong gara | Kéo chuột để xoay, cuộn để thu phóng | Kéo một ngón để xoay, chụm hoặc tách để thu phóng |

Khi lái trên điện thoại, kéo hai ngón để xoay góc nhìn, chụm hoặc tách để thu phóng. Lái vào khu vực của trạm, chọn biển chỉ dẫn hoặc mở **Bản đồ** để xem nội dung.

## Chạy trên máy

Triplet Island dùng HTML, CSS, JavaScript, Three.js và Web Audio API. Mở dự án qua một máy chủ HTTP tĩnh bằng trình duyệt hỗ trợ WebGL.

Nếu đã có PHP CLI, chạy các lệnh sau rồi mở [bản local](http://localhost:8080/).

```sh
git clone https://github.com/TripleT511/triplet-island.git
cd triplet-island
php -S localhost:8080
```

Nếu dùng Laragon, đặt thư mục dự án trong `www`, khởi động máy chủ rồi mở địa chỉ local của dự án.

## Triển khai và cập nhật

Khi thay đổi JavaScript, CSS hoặc favicon, chạy lệnh sau tại thư mục gốc với Node.js.

```sh
node scripts/version-assets.cjs
```

Lệnh cập nhật mã phiên bản trong `index.html` theo nội dung tài nguyên. Sau đó đưa `index.html` và `assets/` lên host tĩnh. Bạn có thể giữ `scripts/` trong repo để dùng ở lần cập nhật sau.

Với GitHub Pages, vào **Settings → Pages**, chọn **Deploy from a branch** rồi chọn nhánh `main` và thư mục `/(root)`. Đưa các thay đổi trong `index.html` và `assets/` lên nhánh đó để xuất bản bản mới. [Hướng dẫn GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch)

## Nguồn tài nguyên

- Mô hình Porsche 911 GT3 (992) của **Ddiaz Design**, được chỉnh sửa cho Triplet Island. [Ghi công mô hình và tham chiếu tem xe](assets/models/CAR-CREDITS.txt)
- Tiếng pô GT3 RS lấy từ dự án **Supercar Engine Sound**. [Ghi công mẫu âm thanh](https://github.com/justinagaudelli-eng/supercar-engine-sound/blob/main/public/samples/CREDITS.md#gt3rs)
- Phông chữ **Be Vietnam Pro** và **Barlow Condensed**. [Thông tin giấy phép phông chữ](assets/fonts/)
