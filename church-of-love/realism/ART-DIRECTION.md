# Church of Love: định hướng mỹ thuật cho 6 lượt nâng cấp

**Cảm xúc.** Một nhà thờ giáo xứ Công giáo ấm áp lúc chín giờ sáng: nắng thấp qua kính màu, mùi sáp ong, gỗ sồi đã được bao bàn tay vịn vào. Vết mòn là dấu của nhiều năm được chăm sóc, không phải đổ nát. Mắt người xem luôn đi theo thứ tự: bàn thờ → thánh giá → kính màu → ghế gỗ.

**Nguyên tắc.** Tỷ lệ thật (1 đơn vị = 1 m). Khung ứng dụng luôn là cột dọc rộng khoảng 430 px, kể cả trên máy tính: ở cách 10 m, 1 px ≈ 1,8 cm. Chi tiết nhỏ hơn 1 px thì bỏ hoặc gộp vào map, không dựng hình. Mỗi lượt phải tắt được riêng (`?rl=`).

## Mục tiêu theo vật liệu (lượt 2–6)

| Vật liệu | Base colour (sRGB) | Roughness | Metalness | Normal | envMapIntensity |
|---|---|---|---|---|---|
| Sồi ghế (`p1:pewOak`) | giữ map, lệch tông ≤ 5 % | 0,45–0,65; mép tay vịn 0,35 | 0 | 0,15–0,3 theo thớ | 0,25–0,4 |
| Sồi đậm (`p1:pewOakDark`) | giữ `#c49a6c` × map | 0,38–0,5 | 0 | 0,15–0,25 | 0,3–0,45 |
| Đá tường, hậu cung | giữ map hiện có | 0,88–0,97; mạch vữa 1,0 | 0 | đã có từ lượt 1, không chồng thêm | ≤ 0,2 |
| Đá cẩm thạch cung thánh | `#e2d5c0` × map | 0,28–0,4 | 0 | ≤ 0,1 | 0,15–0,3 |
| Đồng thau, mạ vàng | `#b88a3c`–`#c9953f` | 0,25–0,4 (có biến thiên ±0,08) | 0,9–1,0 | ≤ 0,1 | 0,8–1,1 |
| Chì, sắt cửa sổ | `#26221f`–`#34363a` | 0,45–0,65 | 0,35–0,6 | 0 | 0,6–0,9 |
| Sáp nến | `#f6ecd6` | 0,45–0,55 | 0 | 0 | 0,2 |
| Khăn bàn thờ | `#fbf6ec`, không quá 0,92 | 0,85–0,95 | 0 | 0,2 sợi dệt | ≤ 0,1 |
| Đá vườn | giữ map | 0,85–0,95 | 0 | 0,3–0,5 | ≤ 0,2 |

- **Lượt 3, phản chiếu.** Chỉ kính, đồng thau, gỗ đánh bóng. Trên gỗ, vệt sáng không vượt quá +12 % độ sáng nền; không có phản chiếu kiểu gương trên sàn.
- **Lượt 4, bloom.** Chỉ ngọn lửa và nguồn sáng thật. Ngưỡng ≥ 1,0 (tuyến tính), cường độ 0,15–0,3, bán kính ≤ 2 % chiều cao khung. Kính màu không được vào bloom; khuôn mặt thiên thần phải giữ nguyên nét.
- **Lượt 5, luồng nắng và sương.** Opacity luồng nắng ≤ 0,12; độ tương phản của bàn thờ nhìn từ hàng ghế cuối giảm không quá 6 %. Không thêm sương trong vườn ở dưới 25 m.
- **Lượt 6, chỉnh màu.** Ấm nhẹ (+150 đến +300 K), không có pixel trắng cháy mới. Nền cung thánh trước bàn thờ **đang cháy trắng trong bản gốc**: lượt 2 hoặc 6 nên kéo xuống ≤ 245/255. Bóng sâu nhất giữ ≥ 8/255 và vẫn thấy chi tiết.

## Nên
- Bo cạnh bắt sáng thay cho cạnh sắc; mạch ghép thật thay cho đường vẽ.
- Tông riêng rất nhẹ cho từng ghế, từng khối đá.
- Ưu tiên nơi mắt đến gần: đầu ghế ở lối giữa, bàn thờ, tượng và lối đi trong vườn.

## Không nên
- Không thêm vật che mặt các hình thánh, không thêm thanh sắt vào năm cửa kính hậu cung.
- Không dựng gác ca đoàn: bản này không có; "choir" nghĩa là khu cung thánh.
- Không bụi bẩn, nứt vỡ, rêu phủ dày, hay gỗ bóng như nhựa.
- Không đổi khung máy, tỷ lệ, bố cục, vùng chạm.
