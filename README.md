# Hustly · Competition workspace

Bản web độc lập phục vụ thử nghiệm quy trình đăng ký. [Báo cáo khảo sát](AUDIT.md) và [bằng chứng công khai](workflow-evidence.json) mô tả trang gốc. Bản mới không kết nối vào tài khoản hay hệ thống sản xuất của Hustly Space.

## AI Organizer Assistant (HACK@HUSTLY 2026)

Trợ lý AI cho ban tổ chức: dán mô tả thô → AI soạn tin đăng đầy đủ và chỉ ra mâu thuẫn → đăng → AI trả lời câu hỏi thí sinh từ tin đăng → AI sàng lọc bài nộp theo rubric, gắn cờ bài cần xem lại. Xem [PLAN.md](PLAN.md).

- Máy chủ ưu tiên `OPENAI_API_KEY` trong `.env` (mặc định `OPENAI_MODEL=gpt-5.4-mini`). Nếu không có khóa OpenAI, máy chủ dùng `ANTHROPIC_API_KEY` hoặc `ANTHROPIC_AUTH_TOKEN` (mặc định `AI_MODEL=claude-opus-5-5`). Khi API báo lỗi, máy chủ giữ nguyên nhà cung cấp đã chọn.
- Không có thông tin xác thực thì ứng dụng hiển thị nhãn "Simulated AI" và chạy mô phỏng theo quy tắc. Đặt `AI_MODE=simulated` để buộc chạy mô phỏng ngay cả khi có khóa. Khởi động lại máy chủ sau khi thay đổi `.env`.
- `SEED_DEMO=1` tạo sẵn một cuộc thi mẫu đã đăng với 6 bài nộp giả lập. Đăng nhập bằng `organizer@example.test` rồi mở Organize.
- [render.yaml](render.yaml) chỉ dành cho bản trình diễn công khai với `NODE_ENV=demo` và `PUBLIC_DEMO=1`. Máy chủ dùng kho dữ liệu thử riêng, hiện mã trên màn hình và cho phép đăng nhập bằng bất kỳ địa chỉ nào. Chỉ dùng dữ liệu giả. Tài khoản số điện thoại và email thử nghiệm hoàn toàn riêng biệt.
- Kiểm thử: `test/organizer.test.js` chạy toàn bộ luồng ở chế độ mô phỏng.

## Chạy trên máy

Dùng Node.js 24.10 trở lên. Bản này đã được kiểm tra trên Windows với Node.js 26.14.0 và Chrome.

1. Chạy `npm ci` lần đầu. Mở **Start-Hustly.cmd** trên Windows hoặc chạy `npm start` tại thư mục chứa server.js. Giao diện đã được biên dịch sẵn trong public.
2. Mở [http://127.0.0.1:4173](http://127.0.0.1:4173). Giữ tiến trình máy chủ hoạt động trong khi thử.
3. Chọn **Get started**, nhập địa chỉ mẫu như `alex@example.test`, lấy mã 6 số hiện ở ô **Test code** và xác nhận. Lần đầu tiên, nhập tên hiển thị để đồng đội và ban tổ chức nhận ra bạn. Lần sau dùng lại địa chỉ đã đăng ký. Có thể sửa tên và sở thích trong **My account**.

**Chế độ thử không chứng minh quyền sở hữu email.** Người dùng máy có thể đọc mã cho địa chỉ bất kỳ. Chỉ chạy trên máy riêng và dùng thông tin giả. Không công bố cổng này qua mạng. Dữ liệu thử lưu trong data/sandbox.sqlite.

### Thử với hai người

- Cửa sổ thường chọn GreenTech Hackathon → Create team. Tên đội cần khác tên cá nhân để dễ nhận biết. Có thể bật công khai để nhận yêu cầu. Sao chép mã mời.
- Cửa sổ ẩn danh chọn cùng cuộc thi → Join a team. Dùng tài khoản mẫu thứ hai, nhập mã hoặc gửi yêu cầu vào đội công khai.
- Giữ chi tiết đội mở ở cửa sổ đầu. Danh sách thành viên và yêu cầu tự cập nhật. Nếu có yêu cầu thì chọn **Accept**. Kiểm tra danh sách, chọn **Register team** và xác nhận. Máy chủ từ chối nếu danh sách thay đổi trong lúc xác nhận.
- Cả hai cửa sổ đều thấy biên nhận trong My events. Trưởng đội có thể nộp URL dự án. Thành viên chỉ xem. Dùng Future Forms để thử đăng ký cá nhân. Saved chỉ là dấu trang.

### Theo dõi đăng ký

Tạo và đăng cuộc thi bằng **Organize**. Mở cuộc thi của bạn, chọn **Registrations** để xem mã biên nhận, thời điểm đăng ký, trưởng đội, thành viên và tình trạng nộp bài. Có thể tìm theo tên hoặc mã và lọc theo tình trạng nộp bài. Số đội, lượt cá nhân, người dự thi và bài nộp được tính riêng. Đội nháp và bài mẫu không tính vào các số này. **Submissions** vẫn dành cho chấm bài.

Khi trưởng đội xác nhận, mọi thành viên nhận cùng biên nhận. Nếu đổi giới hạn số người làm đội đang có mất quyền tham gia, máy chủ từ chối lưu. Không thể thay đổi danh sách sau khi đăng ký.

### Gửi mã qua SMTP

Chạy `npm ci`, sao chép .env.example thành .env và cấu hình SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS và MAIL_FROM do nhà cung cấp email cấp. Khởi động lại máy chủ. Không gửi thông tin bí mật qua chat hoặc Git. Cổng 465 dùng TLS trực tiếp, cổng 587 yêu cầu STARTTLS. Thư chỉ gửi khi yêu cầu mã. Khi có SMTP, phản hồi API không kèm mã và tài khoản lưu riêng trong data/members.sqlite.

Mã hết hạn sau 10 phút, tối đa 5 lần nhập cho một mã, gửi lại sau 30 giây. Phiên kéo dài tối đa 7 ngày. Tải lại cùng thẻ khi nhập mã sẽ khôi phục bước xác minh và cuộc thi đang chọn. Mã xác minh không được ghi vào sessionStorage.

### Vận hành với tài khoản thật

- Dùng `NODE_ENV=production`, cấu hình SMTP như trên, bỏ `PUBLIC_DEMO` và `SEED_DEMO`. Chỉ các cuộc thi do người tổ chức đăng mới xuất hiện. Mỗi tài khoản đã xác minh có thể đăng cuộc thi riêng. Chỉ chủ cuộc thi xem được bảng đăng ký của cuộc thi đó.
- Đặt `APP_ORIGIN` thành URL HTTPS gốc, không có dấu gạch cuối. Proxy giữ nguyên Host và truyền trực tiếp luồng sự kiện `/api/updates` mà không gom bộ đệm. Chỉ bật `TRUST_PROXY=1` nếu proxy tin cậy nối địa chỉ máy khách vào cuối X-Forwarded-For. Máy chủ mặc định lắng nghe trên 127.0.0.1.
- Đặt `DB_PATH` thành đường dẫn tuyệt đối tới tệp SQLite trên ổ lưu trữ bền vững do dịch vụ gắn vào. Chỉ dùng cơ sở dữ liệu email đã xác minh hoặc tệp mới. Sao lưu bằng lệnh `.backup` của SQLite, giữ bản sao ngoài máy chủ và thử khôi phục trước khi nhận dữ liệu thật. Đường dẫn tuyệt đối không tự bảo đảm ổ đĩa tồn tại sau khi triển khai lại.
- Chạy một tiến trình. Phiên, hồ sơ, danh sách đội và biên nhận nằm trong SQLite. Mã đang chờ, giới hạn tần suất và kết nối trực tiếp nằm trong bộ nhớ. Sau khi khởi động lại, người đang xác minh cần yêu cầu mã mới. Trình duyệt tự kết nối lại và tải dữ liệu theo phiên, kiểm tra mỗi 3 giây nếu mất kết nối trực tiếp.

### Phát triển và kiểm thử

- `npm ci` cài gói theo package-lock.json. `npm run build` biên dịch React, Tailwind và phông chữ. `npm run build -- --art` dựng lại tranh minh họa bằng mã trong src/art.js.
- `npm test` chạy ba nhóm kiểm thử trên cơ sở dữ liệu tạm, với máy chủ SMTP thử nội bộ có TLS. Không gửi thư ra ngoài.
- `npm run browser` dùng Chrome hoặc Chromium (có thể đặt `CHROME_PATH`). Bộ thử gồm hai tài khoản demo và năm tài khoản qua SMTP nội bộ, proxy HTTPS cục bộ và tệp SQLite tạm. Kiểm tra lời mời, duyệt yêu cầu, cập nhật trực tiếp, bảng đăng ký, nộp bài, đăng nhập lại và khởi động lại máy chủ.
- Các hạn mẫu được tính từ lần khởi chạy đầu trên từng cơ sở dữ liệu, sau đó giữ nguyên. Thời gian hiển thị theo giờ Việt Nam. Xem events.js để thay bộ dữ liệu và server.js để kiểm tra quy tắc đăng ký.
