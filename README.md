# Triplet Island

**Triplet Island** là portfolio 3D của Tran Thanh Tam. Sau tay lái chiếc Porsche 911 GT3 số 95, bạn có thể men theo đường ven biển để khám phá ba trạm **Giới thiệu**, **Dự án** và **Kết nối**, hoặc rẽ lên phía bắc để thử sức tại Triplet GP.

[**Lái thử trên trình duyệt →**](https://tam.sikido.com/)

## Một vòng quanh đảo

Từ vạch xuất phát bên dòng chữ TRIPLET, con đường dẫn qua sân drift, vườn hoa và cối xay gió. Bản đồ tương tác hiển thị các điểm đến và vẽ tuyến đường theo vị trí xe. Trời chuyển từ nắng sang mưa, đèn xe bật khi đêm xuống và tiếng động cơ thay đổi theo từng nhịp ga.

## Triplet GP

Đường đua dài **5,281 km** theo [tọa độ Yas Marina](https://github.com/bacinger/f1-circuits/blob/master/circuits/ae-2009.geojson) của Tomislav Bacinger ([MIT](assets/yas-LICENSE.txt)). Ba chặng dài 1.203 m, 2.349 m và 1.729 m theo [sơ đồ FIA](https://www.fia.com/system/files/decision-document/2026_yas_marina_event_-_circuit_map_-_f2_-_yas_marina_2026.pdf). Cầu vượt, cao độ và cảnh quan được mô phỏng để nối đường đua với đảo. Bản đồ hướng Bắc có thể kéo, cuộn hoặc chụm hai ngón để thu phóng.

Nhấn **C** hoặc nút camera để đổi giữa góc nhìn sau xe và ghế lái. Camera ghế trái dùng nội thất 3D của mẫu 911 GT3 (992). Vô lăng xoay theo bánh trước. Gương giữa và gương bên dùng chung một camera phía sau, với tần số mục tiêu khi chạy là 30 Hz ở chế độ Tự động, 60 Hz ở Sắc nét và 20 Hz ở Tiết kiệm hoặc khi Tự động giảm hiệu ứng. Trình duyệt ghi nhớ góc nhìn. Vào **Cài đặt → Xem xe** để ngắm xe từ bên ngoài.

**Ga tự động** chỉ có trong trường đua. Nhấn **G** hoặc bấm nút Ga tự động để bật hoặc tắt. Giữ **↓** hoặc **S** để phanh, thả ra để tăng tốc. Trên điện thoại, giữ nút **Phanh**. Tắt ga tự động trước khi lùi. Rời sân sẽ tắt ga tự động.

Trong lúc đua, nhấn **L** hoặc bấm **Racing Line** để bật hoặc tắt dải vạch gợi ý trên mặt đường. Vạch xanh gợi ý tăng ga, vàng nhả ga và đỏ phanh. Màu thay đổi theo tốc độ xe và độ cong của đường. Trình duyệt ghi nhớ lựa chọn này.

## Công nghệ

- **Three.js và WebGL** dựng hòn đảo, xe và đường đua 3D.
- **HTML, CSS và JavaScript** tạo giao diện xanh navy lấy cảm hứng từ F1, hỗ trợ bàn phím và màn hình cảm ứng.
- **Web Audio API** phối tiếng động cơ, sóng biển và thời tiết.
- **PHP** lưu Top 10 dùng chung. IndexedDB lưu bản sao ở `triplet-gp-yas5281 → standings → sharedTop10`. Khi không kết nối được API, kết quả cục bộ ở khóa `top10` không tự gửi lên máy chủ.

## Chơi trên máy tính

Từ thư mục gốc dự án, chạy `php -S 127.0.0.1:8060` với PHP 8 và mbstring. Giữ cửa sổ PHP mở khi chơi và truy cập [http://127.0.0.1:8060/](http://127.0.0.1:8060/) trong các trình duyệt trên cùng máy.

Mở trực tiếp `index.html` bằng `file://` chỉ lưu riêng trong từng trình duyệt. Thành tích cũ ở chế độ này không tự chuyển sang BXH chung.

## Triển khai BXH

Triển khai `index.html` và `assets/` cùng nhau. Dùng PHP 8 với mbstring, khuyến nghị bật intl. Cho PHP quyền ghi vào `assets/leaderboard/data/` hoặc quyền tạo thư mục này. Giữ lại `assets/leaderboard/data/yas5281.json` qua các lần triển khai. Khi nâng cấp, giữ `leaderboard/data/yas5281.json` hoặc `gp-data/yas5281.json` để API đọc điểm cũ cho tới khi lưu thành công BXH mới. Máy chủ tĩnh chỉ hỗ trợ chơi cục bộ.

Mở `assets/leaderboard/gp.php` trên cùng domain để kiểm tra phản hồi JSON có trường `rows`. Sau khi lưu một vòng hợp lệ, mở trang bằng trình duyệt khác hoặc vào lại trường đua để tải BXH. Mỗi tên giữ vòng nhanh nhất. API kiểm tra tên và thời gian tối thiểu, chưa xác thực danh tính hay kiểm chứng lượt chạy trên máy chủ.

Chạy `node tools/test-gp.cjs` để kiểm tra API trên dữ liệu tạm và `node tools/test-circuit.cjs` để kiểm tra đường đua và bản đồ.

## Nguồn tài nguyên

- Mô hình Porsche 911 GT3 (992) của **Ddiaz Design**, được chỉnh sửa cho Triplet Island. [Ghi công mô hình và tham chiếu tem xe](assets/models/CAR-CREDITS.txt)
- Tiếng pô GT3 RS lấy từ dự án **Supercar Engine Sound**. [Ghi công mẫu âm thanh](https://github.com/justinagaudelli-eng/supercar-engine-sound/blob/main/public/samples/CREDITS.md#gt3rs)
- Phông chữ **Be Vietnam Pro** và **Barlow Condensed**. [Thông tin giấy phép phông chữ](assets/fonts/)
