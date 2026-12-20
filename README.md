# Triplet Island

**Triplet Island** là portfolio 3D của Tran Thanh Tam. Sau tay lái chiếc Porsche 911 GT3 số 95, bạn có thể men theo đường ven biển để khám phá ba trạm **Giới thiệu**, **Dự án** và **Kết nối**, hoặc rẽ lên phía bắc để thử sức tại Triplet GP.

[**Lái thử trên trình duyệt →**](https://tam.sikido.com/)

## Một vòng quanh đảo

Từ vạch xuất phát bên dòng chữ TRIPLET, con đường dẫn qua sân drift, vườn hoa và cối xay gió. Bản đồ tương tác hiển thị các điểm đến và vẽ tuyến đường theo vị trí xe. Trời chuyển từ nắng sang mưa, đèn xe bật khi đêm xuống và tiếng động cơ thay đổi theo từng nhịp ga.

## Triplet GP

Lái tới cổng Triplet GP phía Bắc hoặc chọn **Triplet GP → Đến ngay** trên bản đồ đảo. Màn hình chọn trường đua hiển thị sơ đồ, kỷ lục cá nhân và BXH chung. Chọn **Vào đường đua** để xuất phát tại Yas Marina. Nút **Rời sân** hoặc **Esc** đưa xe về cổng trên đảo. Tùy chỉnh hỗ trợ chung cho mọi sân trong **Cài đặt → Hỗ trợ lái**.

Yas Marina dài **5,281 km** theo [tọa độ của Tomislav Bacinger](https://github.com/bacinger/f1-circuits/blob/master/circuits/ae-2009.geojson) ([MIT](assets/yas-LICENSE.txt)). Ba chặng tính giờ dài 1.203 m, 2.349 m và 1.729 m. Nút bản đồ và phím **M** mở bản đồ chỉ đường trên đảo hoặc chuyển giữa bản đồ đoạn đường phía trước và sơ đồ cả vòng trong sân.

Sơ đồ [Yas Marina năm 2021](https://www.fia.com/sites/default/files/decision-document/2021%20Abu%20Dhabi%20Grand%20Prix%20-%20Circuit%20Map.pdf) và [Abu Dhabi GP 2026](https://api.fia.com/system/files/decision-document/2026_abu_dhabi_grand_prix_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_and_red_zone.pdf) cùng thể hiện cấu hình Grand Prix 16 cua. Nút **Vào đường đua** trên HTTP tải phiên bản nén của GLB nguồn. Tim đường, độ cao và độ nghiêng lấy từ lưới asphalt của mô hình. Cả bản GLB và bản dựng nhẹ dùng chiều dài tính giờ 5,281 km và cùng các mốc sector. **Vào bản dựng nhẹ** xuất hiện khi tải mô hình thất bại hoặc mở bằng `file://`.

Để dựng lại GLB nén và dữ liệu đường chạy, dùng `node tools/build-yas-marina.cjs` với `sharp` và file nguồn `yas_marina_circuit_abu_dhabi_2021_layout.glb` ở thư mục gốc. [Nguồn và giấy phép mô hình](assets/models/CAR-CREDITS.txt)

Sau lần lưu đầu tiên, trình duyệt nhớ tên tay đua và tự gửi các vòng hợp lệ phá kỷ lục cá nhân. Có thể bỏ tên đã lưu trong **Cài đặt → Tên tay đua**. Hàng **S1–S3** hiện chênh lệch theo giây với thời gian nhanh nhất của bạn ở từng sector. Xanh là cải thiện cá nhân, vàng là chậm hơn, tím là nhanh hơn dữ liệu sector trên Top 10. Khi chưa có mốc cá nhân, ô hiện thời gian sector. Game chỉ cập nhật kỷ lục sector sau một vòng hợp lệ.

**Garage** nằm cạnh trạm **Dự án**. Lái tới cửa và nhấn **E**, chọn **Garage → Đến ngay** trên bản đồ hoặc vào **Cài đặt → Đến garage**. Chọn biểu trưng trên một trong năm cửa để xem mẫu xe 3D tương ứng.

Garage có Porsche 911 GT3 Widebody, Oracle Red Bull Racing RB22, Mercedes-AMG F1 W17, Scuderia Ferrari SF-26 và Mercedes-AMG GT3 Evo 2020. Bấm **Lái xe** để lưu lựa chọn trên trình duyệt hoặc **Trở lại** để giữ xe cũ. Bạn có thể lái cả năm xe trên đảo và trong trường đua. [Nguồn và giấy phép mô hình](assets/models/CAR-CREDITS.txt)

Nhấn **C** hoặc nút camera để đổi giữa góc sau xe và **Cockpit**. Các xe F1 có thêm góc **TV Pod** trên mũ tay đua. Ở góc Cockpit, game ẩn trụ giữa của halo. Vòng halo và hai gương bên vẫn hiện. Trình duyệt nhớ góc nhìn theo nhóm xe. Vào **Cài đặt → Xem xe** để xoay và phóng to xe.

Trong trường đua, ba xe F1 dùng hộp số tám cấp với đặc tính riêng. SF-26 xuất phát nhanh và có tốc độ cuối đường thẳng thấp hơn. RB22 xoay xe nhanh ở cua chậm. W17 ổn định hơn ở cua nhanh và duy trì lực đẩy trên đường thẳng dài. Các hệ số là ước tính của game dựa trên [phân tích Ferrari](https://www.formula1.com/en/latest/article/the-state-of-play-at-ferrari-after-three-rounds-of-the-2026-season.1Mz6eCCYFvJqGtc3wf10al.1Mz6eCCYFvJqGtc3wf10al), [phân tích RB22 và W17 tại Qatar](https://www.motorsport.com/f1/news/red-bulls-weaknesses-were-exposed-in-qatar-but-these-may-shape-its-risky-2027-plans/10879651/) và [thông số công khai của Mercedes](https://www.mercedesamgf1.com/f1-w17-2026-technical-specifications).

Đảo và trường đua dùng chung đồng hồ với các nhãn **KPH**, **RPM**, đèn vòng tua và báo sang số. Khi lái F1 trên trường đua, đồng hồ bên trái hiển thị **BATT**. **HARVESTING** báo thu hồi điện khi nhả ga hoặc phanh, **OVERTAKE** báo đang kích hoạt BOOST, còn biểu tượng cánh gió sáng khi xe chuyển sang **STRAIGHT MODE**. Giữ **Space** hoặc nút **BOOST** để yêu cầu thêm tối đa 150 kW khi pin và độ bám cho phép.

Âm thanh Mercedes được tổng hợp bằng Web Audio theo vòng tua, tải động cơ và chuyển số. W17 dùng V6 turbo hybrid, GT3 Evo dùng V8 hút khí tự nhiên và hộp số sáu cấp.

Khi mở qua HTTP, chế độ **Tự động** và **Tiết kiệm** tải mẫu RB22 có texture nhẹ hơn. **Sắc nét** và chế độ mở file trực tiếp dùng mẫu gốc. W17, AMG GT3 và SF-26 dùng các gói nén có texture thu nhỏ cho mọi cấu hình. Cần trình duyệt hỗ trợ DecompressionStream. Chọn xe mới sẽ hủy yêu cầu xem trước cũ. Dùng `node tools/build-formula.cjs` với `sharp` để dựng lại các gói từ GLB gốc. Thêm tham số `w17`, `amg`, `rb22` hoặc `sf26` để dựng riêng từng mẫu.

Mô hình dùng 4 MJ pin, giới hạn thu hồi 8,5 MJ mỗi vòng, công suất điện tối đa 350 kW trên đoạn thẳng và 250 kW ở khu vực khác, giảm về 0 ở 345 km/h. Qua vạch hết vòng không làm đầy pin. Chế độ chạy đơn không có Overtake. Các thông số lực kéo, lực cản và phân bổ điện là ước tính cho game. Porsche GT3 dùng hộp số và mô hình vận tốc riêng, tối đa 318 km/h trong trường đua. Trên đảo, cả hai xe đều giới hạn ở 144 km/h.

**Ga tự động** chỉ có trong trường đua. Nhấn **G** hoặc bấm nút Ga tự động để bật hoặc tắt. Xe vẫn có thể tăng tốc khi giữ lái qua cua rộng. Lực kéo giảm khi lốp cần nhiều độ bám để đổi hướng và tăng trở lại khi xe thoát cua. Giữ **↓**, **S** hoặc nút **Phanh / Lùi** trên điện thoại để phanh. Giữ tiếp khi xe dừng để lùi, thả ra để xe tự chạy tới. Rời sân sẽ tắt ga tự động.

Khi vào cua quá nhanh, bánh trước có thể mất độ bám khiến xe chạy rộng ra ngoài. Nhả bớt ga và giảm góc lái để lấy lại độ bám. Phanh mạnh trong cua làm tải trọng dồn về trước và có thể khiến đuôi xe trượt ra ngoài. Nhả phanh dần và đánh lái nhẹ về phía đuôi xe đang trượt. Xe F1 có lực ép khí động học lớn hơn GT3 khi chạy nhanh trong trường đua.

Mở **Cài đặt → Setup xe** trên đảo hoặc trong sân. **Normal** là cấu hình mặc định, **High grip** ưu tiên bám cua nhanh, **Top speed** ưu tiên tốc độ đường thẳng. Chỉnh tay rồi lưu để tạo hoặc thay thế bản **Cá nhân** của xe hiện tại. Chọn lại một cấu hình có sẵn vẫn giữ bản cá nhân. Thay đổi chỉ áp dụng trong Triplet GP. Khi chỉnh giữa vòng, đồng hồ vẫn chạy và **Lưu & đua lại** đưa xe về vạch xuất phát. **Trở lại** bỏ mọi thay đổi chưa lưu.

Trong Triplet GP, lực kéo GT3 phụ thuộc vòng tua, mô-men xoắn và cấp số. Porsche dùng [tỉ số truyền PDK của 911 GT3 992](https://newsroom.porsche.com/dam/jcr%3A15fa49de-7fc3-4770-a09d-1b8bf451ddbd/PAG-992-911GT3-PDK-EN.pdf). Mercedes-AMG GT3 Evo dùng các mốc 373 kW, 589 Nm, chuyển số ở 7.100 vòng/phút và giới hạn 7.600 vòng/phút theo [bảng thông số và hướng dẫn lái iRacing](https://s100.iracing.com/wp-content/uploads/2024/01/Mercedes-AMG-GT3-2020-Manual-V8.pdf). Tỉ số truyền AMG, các điểm nội suy mô-men, quán tính và lực cản là ước tính cho game. Giới hạn tốc độ Normal lần lượt là 318 và 290 km/h.

Trong trường đua, Porsche 911 GT3 đổi hướng nhanh hơn và đuôi xe xoay nhiều hơn khi nhả ga giữa cua. Mercedes-AMG GT3 Evo ổn định hơn khi nhả ga và có quãng phanh ngắn hơn. Điểm phanh trên Racing Line thay đổi theo xe và trạng thái ABS. Các thông số này được cân chỉnh cho trò chơi.

Trong **Cài đặt** của trường đua, **Chống bó cứng phanh (ABS)** và **Kiểm soát lực kéo (TC)** mặc định bật cho cả bốn xe. ABS hạn chế bó bánh khi phanh mạnh. TC giảm lực kéo khi tăng ga lúc đang đánh lái để hạn chế trượt bánh sau. Cả hai đều không tự phanh trước cua. Bạn có thể tắt riêng từng mục và trình duyệt sẽ lưu lựa chọn.

Trong lúc đua, nhấn **L** hoặc bấm **Racing Line** để chuyển giữa đoạn đường phía trước, chỉ vùng phanh và tắt. Vạch xanh gợi ý tăng ga, vàng nhả ga và đỏ phanh. Đoạn gợi ý dài hơn khi xe chạy nhanh và mờ dần ở đầu xa.

Trong **Cài đặt** của trường đua, **Hỗ trợ phanh** mặc định **Tắt**. Bạn tự phanh bằng **S** hoặc **↓**. Chọn **Chỉ nhả ga** để xe tự giảm ga trước cua. Các mức **Thấp**, **Trung bình** và **Cao** cho phép xe tự phanh với tối đa 30%, 65% và 100% lực phanh khi bạn giữ ga hoặc bật ga tự động. Ở hai mức đầu, bạn vẫn cần tự phanh thêm trước cua gắt. Vạch gợi ý hoạt động độc lập. Game giữ lựa chọn đã lưu, trong đó mức **Hỗ trợ phanh** cũ tương ứng với **Cao**.

Tắt **Hỗ trợ đánh lái** nếu muốn tự kiểm soát toàn bộ góc lái trong cua. Trình duyệt ghi nhớ các lựa chọn hỗ trợ và vạch gợi ý.

Nếu xe bị kẹt hoặc quay ngược hướng, nhấn **R** hoặc chọn **Cài đặt → Trở lại giữa đường**. Xe dừng ở giữa đường ngay tại đoạn hiện tại, hướng theo chiều đua. Đồng hồ vẫn chạy và các chặng đã qua được giữ nguyên. Nếu đang giữ **W** hoặc **↑** khi nhấn **R**, xe sẽ tăng tốc lại ngay. Chọn **Đua lại** để bắt đầu lại từ vạch xuất phát.

## Công nghệ

- **Three.js và WebGL** dựng hòn đảo, xe và đường đua 3D.
- **HTML, CSS và JavaScript** tạo giao diện xanh navy lấy cảm hứng từ F1, hỗ trợ bàn phím và màn hình cảm ứng.
- **Web Audio API** phối tiếng động cơ, sóng biển và thời tiết.
- **PHP** lưu Top 10 dùng chung. IndexedDB lưu bản sao ở `triplet-gp-yas5281 → standings → sharedTop10`. Khi API gián đoạn, trình duyệt giữ thành tích đang chờ và thử lại khi vào sân, kết nối trở lại hoặc bấm **Gửi lại**. Kết quả đã lưu riêng ở khóa `top10` giữ chế độ riêng tư.

## Chơi trên máy tính

Từ thư mục gốc dự án, chạy `php -S 127.0.0.1:8060` với PHP 8 và mbstring. Giữ cửa sổ PHP mở khi chơi và truy cập [http://127.0.0.1:8060/](http://127.0.0.1:8060/) trong các trình duyệt trên cùng máy.

Mở trực tiếp `index.html` bằng `file://` chỉ lưu riêng trong từng trình duyệt. Thành tích cũ ở chế độ này không tự chuyển sang BXH chung.

## Triển khai BXH

Triển khai `index.html` và `assets/` cùng nhau. Dùng PHP 8 với mbstring, khuyến nghị bật intl. Cho PHP quyền ghi vào `assets/leaderboard/data/` hoặc quyền tạo thư mục này. Giữ lại `assets/leaderboard/data/yas5281.json` qua các lần triển khai. Khi nâng cấp, giữ `leaderboard/data/yas5281.json` hoặc `gp-data/yas5281.json` để API đọc điểm cũ cho tới khi lưu thành công BXH mới. Máy chủ tĩnh chỉ hỗ trợ chơi cục bộ.

**Đặt lại Top 10 trên domain**

1. Tạm ngừng nhận thành tích khi thao tác để tránh lượt ghi đồng thời. Sao lưu tệp điểm hiện tại về máy riêng. Nếu chưa có tệp trong `assets/leaderboard/data/`, kiểm tra các đường dẫn cũ ở trên.
2. Trong thư mục triển khai chứa `index.html`, tạo hoặc sửa `assets/leaderboard/data/yas5281.json` thành đúng hai ký tự `[]` (UTF-8 không BOM). Giữ quyền ghi cho PHP. Xóa tệp có thể khiến máy chủ đọc lại điểm cũ.
3. Kiểm tra `assets/leaderboard/gp.php` trả về `{"rows":[],"saved":false}`, sau đó cho phép lưu điểm trở lại. Tải lại trang game để cập nhật Top 10.
4. Kỷ lục cá nhân lưu riêng. Nếu cần xóa kỷ lục vòng và sector trên trình duyệt hiện tại, xóa hai mục `triplet.yas5281Best` và `triplet.yas5281Sectors` trên đúng domain rồi tải lại trang. Bảng chơi ngoại tuyến ở IndexedDB cũng tách riêng với Top 10 chung.

Mở `assets/leaderboard/gp.php` trên cùng domain để kiểm tra phản hồi JSON có trường `rows`. Sau khi lưu một vòng hợp lệ, mở trang bằng trình duyệt khác hoặc vào lại trường đua để tải BXH. Mỗi tên giữ vòng nhanh nhất. API kiểm tra tên và thời gian tối thiểu, chưa xác thực danh tính hay kiểm chứng lượt chạy trên máy chủ.

Chạy `node tools/test-gp.cjs` để kiểm tra API trên dữ liệu tạm và `node tools/test-circuit.cjs` để kiểm tra đường đua và bản đồ.

## Nguồn tài nguyên

- Mô hình Porsche 911 GT3 (992) của **Ddiaz Design**, được chỉnh sửa cho Triplet Island. [Ghi công mô hình và tham chiếu tem xe](assets/models/CAR-CREDITS.txt)
- Tiếng pô GT3 RS lấy từ dự án **Supercar Engine Sound**. [Ghi công mẫu âm thanh](https://github.com/justinagaudelli-eng/supercar-engine-sound/blob/main/public/samples/CREDITS.md#gt3rs)
- Phông chữ **Be Vietnam Pro** và **Barlow Condensed**. [Thông tin giấy phép phông chữ](assets/fonts/)
