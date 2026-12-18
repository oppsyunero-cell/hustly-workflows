# Hustly · Competition workspace

[Bàn giao Ask Hustly cho đồng đội](HANDOFF.md) · Hướng dẫn chạy thử, mời thành viên, kiểm tra 160 tình huống trợ lý và 1.000 tình huống xếp hạng cuộc thi.

Bản web độc lập phục vụ thử nghiệm quy trình đăng ký. [Báo cáo khảo sát](AUDIT.md) và [bằng chứng công khai](workflow-evidence.json) mô tả trang gốc. Bản mới không kết nối vào tài khoản hay hệ thống sản xuất của Hustly Space.

## AI Organizer Assistant (HACK@HUSTLY 2026)

Trợ lý AI cho ban tổ chức: dán mô tả thô → AI soạn tin đăng đầy đủ và chỉ ra mâu thuẫn → đăng → AI trả lời câu hỏi thí sinh từ tin đăng → AI sàng lọc bài nộp theo rubric, gắn cờ bài cần xem lại. Xem [PLAN.md](PLAN.md).

- Máy chủ ưu tiên `OPENAI_API_KEY` trong `.env` (mặc định `OPENAI_MODEL=gpt-5.4-mini`). Nếu không có khóa OpenAI, máy chủ dùng `ANTHROPIC_API_KEY` hoặc `ANTHROPIC_AUTH_TOKEN` (mặc định `AI_MODEL=claude-opus-5-5`). Khi API báo lỗi, máy chủ giữ nguyên nhà cung cấp đã chọn.
- Không có thông tin xác thực thì ứng dụng hiển thị nhãn "Simulated AI" và chạy mô phỏng theo quy tắc. Đặt `AI_MODE=simulated` để buộc chạy mô phỏng ngay cả khi có khóa. Khởi động lại máy chủ sau khi thay đổi `.env`.
- `AI_DAILY_LIMIT` mặc định là 300 lượt gọi AI trực tuyến mỗi ngày, dùng chung cho mọi tài khoản Organizer và thí sinh hỏi về cuộc thi. SQLite lưu số lượt theo ngày, tính từ 0 giờ Việt Nam (UTC+7), độc lập với Ask Hustly. Mỗi nhóm tối đa 12 bài sàng lọc tính một lượt. Lượt gọi bị lỗi vẫn được tính. Khi hết hạn mức hoặc đặt bằng `0`, máy chủ trả HTTP 429 và không chuyển sang mô phỏng.
- Mỗi tiến trình máy chủ cho phép tối đa 3 lượt gọi AI Organizer đồng thời và 30 yêu cầu Organizer có dùng AI mỗi giờ trên mỗi IP. Đổi tài khoản không làm mới hạn mức IP.
- `SEED_DEMO=1` tạo sẵn một cuộc thi mẫu đã đăng với 6 bài nộp giả lập. Đăng nhập bằng `organizer@example.test` rồi mở Organize.
- Triển khai thử công khai: [render.yaml](render.yaml) bật `PUBLIC_DEMO=1`. Chế độ này hiện mã đăng nhập trên màn hình, ai cũng đăng nhập được bằng email bất kỳ, nên chỉ dùng dữ liệu giả.
- Kiểm thử: `test/organizer.test.js` chạy toàn bộ luồng ở chế độ mô phỏng.

## Ask Hustly

Chọn **Ask Hustly** để trò chuyện bằng văn bản ngay trong trang đang xem. Thử hỏi “I want to find events that does not need coding”. Trợ lý gợi ý tối đa ba cuộc thi còn hạn kèm mô tả ngắn. Chọn một cuộc thi để xem bước tiếp theo, **View 3 in Explore** để so sánh, hoặc **Show more** để xem thêm. Hỏi tiếp “Only online” hoặc “Which ones can I enter solo?” để thu hẹp kết quả. Những tìm kiếm phổ biến dùng trực tiếp dữ liệu của danh mục. Trong **Organize**, trợ lý cũng có thể chỉ cách tạo tin, đăng cuộc thi và sàng lọc bài. Người dùng tự bấm nút và xác nhận mọi thao tác.

- Khách có thể hỏi mà không cần đăng nhập. Giới hạn 30 yêu cầu mỗi giờ cho mỗi địa chỉ IP và 600 ký tự mỗi tin nhắn. Bật `TRUST_PROXY=1` chỉ khi proxy tin cậy nối IP của khách vào cuối `X-Forwarded-For`.
- Dùng chung khóa và chế độ AI ở trên. Khi dùng AI trực tuyến, máy chủ gửi câu hỏi, tối đa bốn lượt hỏi đáp gần nhất, tên màn hình, trạng thái đăng nhập, các điều khiển được phép và thông tin cuộc thi công khai. Không chụp màn hình, đọc giá trị trong biểu mẫu hay truy cập micro. Không nhập mã xác minh, mã mời hoặc dữ liệu riêng tư vào chat.
- Lịch sử chỉ nằm trong bộ nhớ của thẻ trình duyệt. **New chat**, tải lại trang hoặc đổi tài khoản sẽ xóa hội thoại. Để hỏi chính thức về thể lệ và chuyển câu hỏi chưa được giải đáp đến ban tổ chức, dùng **Ask a question** trong chi tiết cuộc thi.

## Chạy trên máy

Dùng Node.js 24.10 trở lên. Bản này đã được kiểm tra trên Windows với Node.js 26.14.0 và Chrome.

1. Giải nén nếu đang dùng ZIP. Mở **Start-Hustly.cmd** trên Windows hoặc chạy `npm start` tại thư mục chứa server.js. Giao diện đã được biên dịch sẵn trong public. Bản chạy thử không cần tải thêm gói.
2. Mở [http://127.0.0.1:4173](http://127.0.0.1:4173). Giữ tiến trình máy chủ hoạt động trong khi thử.
3. Chọn **Get started**, nhập địa chỉ mẫu như `alex@example.test`, lấy mã 6 số hiện ở ô Local preview và xác nhận. Mở My account để thay tên hiển thị hoặc chọn sở thích.

**Chế độ thử không chứng minh quyền sở hữu email.** Người dùng máy có thể đọc mã cho địa chỉ bất kỳ. Chỉ chạy trên máy riêng và dùng thông tin giả. Không công bố cổng này qua mạng. Dữ liệu thử lưu trong data/sandbox.sqlite.

### Thử với hai người

- Cửa sổ thường chọn GreenTech Hackathon → Create team. Tên đội cần khác tên cá nhân để dễ nhận biết. Có thể bật công khai để nhận yêu cầu. Sao chép mã mời.
- Cửa sổ ẩn danh chọn cùng cuộc thi → Join a team. Dùng tài khoản mẫu thứ hai, nhập mã hoặc gửi yêu cầu vào đội công khai.
- Quay lại My teams ở cửa sổ đầu, chọn Refresh rồi mở đội. Nếu có yêu cầu thì Accept. Kiểm tra danh sách, chọn Register team và xác nhận. Nếu đang mở chi tiết từ trước, đóng và làm mới danh sách.
- Cả hai cửa sổ đều thấy biên nhận trong My events. Trưởng đội có thể nộp URL dự án. Thành viên chỉ xem. Dùng Future Forms để thử đăng ký cá nhân. Saved chỉ là dấu trang.

### Thử ghép đội với trợ lý

- Chạy với `SEED_DEMO=1` ở chế độ mã thử để tạo 19 đội và 38 thành viên giả lập. Hỏi **Ask Hustly** “I need teammates for GreenTech Hackathon”. Nếu chưa rõ người dùng đang tìm đồng đội mới hay đã có bạn cùng thi, trợ lý hỏi lại trước.
- Chọn **Design**, **Weekends**, **Beginner-friendly**. Mở **Canopy Lab**, xem lại thông tin, chọn **Request to join**, sau đó **Simulate approval** để thử tham gia. Mỗi người có bản sao đội mẫu riêng. Chọn **Leave team** để thử lại.
- Khi đăng đội công khai, trưởng đội chọn vai trò, lịch và tiêu chí mong muốn để hiển thị cùng đội. Khi xin vào đội, chỉ trưởng đội nhận tên hiển thị và ba lựa chọn. Phần trả lời về sở thích được xử lý trong trình duyệt, không gửi cho dịch vụ AI.
- Nếu đã có nhóm bạn, để trống ô **List this team for join requests** và chia sẻ mã riêng. **Join with code** bỏ qua bước ghép đội. Chỉ trưởng đội thật mới có thể duyệt đơn vào đội của họ.

### Thử làm trưởng đội

1. Mở **GreenTech Hackathon**, chọn **Create team** và đặt tên đội. Có thể giữ đội ở chế độ riêng tư. Chọn **Find members** hoặc hỏi “I’m looking for members”.
2. Chọn **Design**, **Weekends**, **Beginner-friendly**. Trợ lý xếp hạng theo kỹ năng cần bổ sung, lịch và cách phối hợp. Có tối đa ba gợi ý. Các tiêu chí trùng khớp được tô xanh. **Edit needs** cho phép thay đổi lựa chọn.
3. Chỉ khi bấm **Invite** mới có lời mời trong ứng dụng. Lời mời không giữ chỗ. Với hồ sơ **Demo**, chọn **Manage invitations**, sau đó **Simulate acceptance**. Trước khi đăng ký, dùng **Remove demo member** để thử lại. Có 15 ứng viên giả lập khi bật chế độ dữ liệu mẫu và không dùng SMTP.
4. Để thử với hai tài khoản, dùng tài khoản thứ hai mở cùng cuộc thi, chọn **Join a team** → **Get invitations**. Xem lại và bấm **Enable invitations** để chia sẻ tên hiển thị và lựa chọn với trưởng đội đang tuyển cho cuộc thi này. Làm mới trang của trưởng đội và tìm lại. Tài khoản thứ hai có thể nhận hoặc từ chối trong **My teams**. **Stop invitations** ẩn hồ sơ và hủy các lời mời đang chờ cho cuộc thi đó.
5. Mời bạn bè ngoài nền tảng bằng **Copy** và gửi mã riêng như trước. Hustly không tự gửi email mời.

### So sánh giải thưởng và độ khó

- Thử hỏi “Which one gives easy payout money?” rồi “Which of these pays the most?”. Xem ba lựa chọn trong **View 3 in Explore**. Mở từng mục **Demo estimate** để xem số người, số bài dự thi, số giải và tỷ lệ bài có thành viên từng vào chung kết.
- Với 18 cuộc thi giả lập, độ khó tăng khi có nhiều bài hơn cho mỗi giải hoặc khi nhiều đối thủ đã vào chung kết. Mỗi đội tính một bài. Dữ liệu mẫu không áp dụng cho tin do ban tổ chức đăng. Tổng giải thưởng được so sánh trong cùng loại tiền tệ. Kết quả chỉ mang tính tham khảo, không bảo đảm trúng giải.
- Chạy `node scripts/contest-report.js contest-review.html`, sau đó mở tệp HTML để tra cứu 1.000 câu hỏi, câu trả lời và bộ dữ liệu. Xem [công thức và cách kiểm thử](HANDOFF.md#compare-contests-as-a-guest).
- Bản demo chung của nhóm dùng [hustly-organizer-ai.onrender.com](https://hustly-organizer-ai.onrender.com/). Kiểm tra phiên bản đang chạy trong Render trước khi phát hành.

### Cải thiện câu trả lời

Khi khởi động, máy chủ huấn luyện bộ phân loại ý định cục bộ từ câu hỏi và nhãn trong [80 tình huống khách](scenarios/guests.js) và [80 tình huống ghép đội](scenarios/teams.js). Mỗi tình huống có bộ dữ liệu riêng để kiểm thử. Câu trả lời dùng thông tin hiện tại của cuộc thi. Mô hình của nhà cung cấp không được tinh chỉnh và hội thoại thật không dùng làm dữ liệu huấn luyện.

Chạy `node --test test/*scenarios.test.js test/guide-intents.test.js` để kiểm tra cách phân loại, câu trả lời, thẻ gợi ý và bước tiếp theo. Các câu hỏi kiểm tra ngoài bộ huấn luyện nằm trong hai tệp kiểm thử tình huống. Khi phát hiện câu trả lời sai, tái hiện bằng dữ liệu giả lập, sửa logic tương ứng và kiểm tra lại cả hai nhóm. Không dùng thông tin tài khoản thật.

### Gửi mã qua SMTP

Chạy `npm ci`, sao chép .env.example thành .env và cấu hình SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS và MAIL_FROM do nhà cung cấp email cấp. Khởi động lại máy chủ. Không gửi thông tin bí mật qua chat hoặc Git. Cổng 465 dùng TLS trực tiếp, cổng 587 yêu cầu STARTTLS. Thư chỉ gửi khi yêu cầu mã. Khi có SMTP, phản hồi API không kèm mã và tài khoản lưu riêng trong data/members.sqlite.

Mã hết hạn sau 10 phút, tối đa 5 lần nhập cho một mã, gửi lại sau 30 giây. Phiên kéo dài tối đa 7 ngày. Máy chủ dùng SQLite và chỉ lắng nghe trên 127.0.0.1. Nếu triển khai với proxy HTTPS, đặt APP_ORIGIN đúng URL gốc không có dấu gạch cuối và giữ nguyên Host. Chế độ production yêu cầu SMTP và HTTPS. Đây là bản thử một tiến trình. Trước khi đưa vào sử dụng thật cần thay dữ liệu mẫu, tích hợp quy trình xét duyệt của ban tổ chức, kiểm tra cấu hình giới hạn theo IP sau proxy và vận hành lưu trữ, sao lưu, bảo vệ dữ liệu. Mã OTP và bộ đếm giới hạn nằm trong bộ nhớ tiến trình.

### Phát triển và kiểm thử

- `npm ci` cài gói theo package-lock.json. `npm run build` biên dịch React, Tailwind và phông chữ. `npm run build -- --art` dựng lại tranh minh họa bằng mã trong src/art.js.
- `npm test` chạy các nhóm kiểm thử trên cơ sở dữ liệu tạm, với máy chủ SMTP thử nội bộ có TLS. Không gửi thư ra ngoài.
- `npm run browser` cần Chrome trên máy. Lệnh thử luồng hai tài khoản với màn hình máy tính và điện thoại.
- Các hạn mẫu được tính từ lần khởi chạy đầu trên từng cơ sở dữ liệu, sau đó giữ nguyên. Thời gian hiển thị theo giờ Việt Nam. Xem events.js để thay bộ dữ liệu và server.js để kiểm tra quy tắc đăng ký.
