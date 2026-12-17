Prototype: [ĐIỀN link Render] · Repo: https://github.com/oppsyunero-cell/hustly-workflows
*Thử nhanh: đăng nhập bằng `organizer@example.test` (mã hiện trên màn hình) → Organize.*

# Founder memo · AI Organizer Assistant cho hustlyspace (hướng **Enhance**)

> Bản nháp do Claude soạn. Các chỗ **[ĐIỀN]** cần số liệu và ảnh chụp thật của đội. Không nộp khi còn chỗ trống.

**1. Bạn thấy gì khi dùng hustlyspace?**
Khi dùng thử cả vai thí sinh và vai BTC (tài khoản hustlytest), chúng tôi thấy chất lượng tin đăng phụ thuộc hoàn toàn vào BTC nhập tay. Ví dụ ngày 16/12/2026, trang Welcome vẫn ghi cuộc thi Vietnam AI Innovation đang mở và còn 23 ngày, nhưng ngày kết thúc lại là 19/07/2026 *[ảnh chụp 1]*. Ở vai thí sinh, một đội đã đăng ký HACK@HUSTLY vẫn thấy "Missed it?" cạnh "Not submitted" *[ảnh chụp 2]*. Khi tin đăng thiếu hoặc mâu thuẫn, thí sinh phải hỏi lại trên Discord hoặc Facebook, và BTC trả lời từng câu một. **[ĐIỀN: ảnh màn hình tạo cuộc thi trong vai BTC, chỉ ra trường nào dễ thiếu]**

**2. Ai đang gặp vấn đề này?**
Chủ yếu là BTC sinh viên và CLB: họ làm tình nguyện, ít thời gian, tự viết thể lệ, trả lời câu hỏi và chấm vòng đơn bằng Google Form và bảng tính. Thí sinh chịu hậu quả: hiểu sai hạn chót và hỏi đi hỏi lại. **[ĐIỀN: phỏng vấn N BTC/CLB, ví dụ "x/N tự trả lời câu hỏi trùng lặp", "chấm vòng đơn mất y giờ cho z bài"]**

**3. Bạn đề xuất gì?** *Enhance*: một trợ lý AI trong dashboard BTC, có 3 việc.
(1) BTC dán bản mô tả thô, AI soạn tin đăng đầy đủ (lịch, tiêu chí chấm có trọng số, FAQ) và **chỉ ra các chỗ mâu thuẫn hoặc thiếu** trước khi đăng. Server chặn đăng khi hạn chót đã qua hoặc trọng số không đủ 100%.
(2) AI trả lời câu hỏi của thí sinh **chỉ dựa trên tin đăng**. Câu nào tin đăng không có thì chuyển cho BTC; câu BTC trả lời có thể thêm thẳng vào FAQ.
(3) AI **sàng lọc bài nộp theo đúng rubric**: chấm 1–5 cho từng tiêu chí, kèm lý do, và gắn cờ các bài cần BTC xem lại, kể cả bài cố "nhắc" AI cho điểm tối đa. BTC luôn là người quyết định và có thể sửa điểm.

**4. AI làm được gì mà cách cũ không làm được?**
Biểu mẫu chỉ kiểm tra được từng ô riêng lẻ. AI đọc cả văn bản tự do của BTC nên thấy được mâu thuẫn giữa các phần (lịch khác thể lệ, quy mô đội khác đối tượng). AI đọc bài pitch và chấm theo rubric riêng của từng cuộc thi, có lý do cho từng điểm, việc mà bộ lọc từ khóa không làm được. Bỏ AI đi thì cả 3 bước quay về làm tay.

**5. Vì sao hustlyspace nên làm nó?**
- **Người dùng và người trả tiền:** BTC dùng hằng ngày. Gói miễn phí giới hạn số lần soạn và chấm; gói BTC trả phí theo cuộc thi. Doanh nghiệp và nhà tài trợ đặt cuộc thi có nhu cầu trả tiền rõ nhất.
- **Vòng lặp tăng trưởng:** tin đăng rõ ràng hơn giúp có nhiều đăng ký hơn, BTC quay lại đăng cuộc thi tiếp, và mỗi câu BTC trả lời làm FAQ tốt dần lên.
- **Khả thi trong 1–3 tháng:** chỉ dùng dữ liệu hustlyspace đã có (tin đăng, đội, bài nộp) và một mô hình qua API. Chi phí ước tính dưới vài USD cho một cuộc thi 50 bài **[ĐIỀN: số đo thật khi chạy live]**.
- **Sau 6 tháng:** gợi ý giám khảo và lịch chấm, tóm tắt vòng thi cho nhà tài trợ, và mở rộng cho CLB và trường.
