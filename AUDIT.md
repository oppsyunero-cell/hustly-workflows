# Hustly Space · Kiểm tra luồng đăng ký và theo dõi cuộc thi

Khảo sát ngày 16/12/2026 theo giờ Việt Nam. Đối tượng là người dự thi, từ lúc tìm cuộc thi đến lúc theo dõi bài nộp. Nguồn chính là giao diện Hustly Space trong Chrome khi chưa đăng nhập và trong phiên đăng nhập sẵn có được chủ tài khoản cho phép. Báo cáo không chứa email, tên đội, danh sách thành viên hoặc mã phiên.

## Ưu tiên sửa

**[Suy luận của tôi · độ chắc chắn cao]** Khi người đã đăng ký mở một cuộc thi, hiển thị đội, hạn nộp và hành động hiện có trước thông báo đóng đơn. Một cuộc thi có thể ngừng nhận đội mới trong khi đội hiện tại vẫn đang thi. Nhãn “đã đóng” riêng lẻ không trả lời được câu hỏi “Đội tôi còn phải làm gì?”.

## Luồng gốc đã đối chiếu

**[Sự thật có nguồn · độ chắc chắn cao với các màn hình đã xem]** Mỗi liên kết bên dưới dẫn đến trang gốc. Giao diện yêu cầu đăng nhập có thể hiển thị khác tùy tài khoản và thời điểm. Các bước ghi lại trong [dữ liệu trích xuất](workflow-evidence.json) là ảnh chụp trạng thái tại thời điểm kiểm tra.

| Luồng | Hành vi quan sát được | Giới hạn kết luận |
|---|---|---|
| Tạo tài khoản | [Trang giới thiệu](https://www.hustlyspace.com/welcome) → Create your free account hoặc [danh sách](https://www.hustlyspace.com/) → Sign Up → [Login account](https://www.hustlyspace.com/auth/login) → Create my account → họ, tên, email, mật khẩu → Sign up. Có lựa chọn đăng nhập bằng Google ở màn hình Login. | Dừng trước khi tạo tài khoản. Tôi không biết hệ thống có yêu cầu xác minh tiếp ở bước sau hay không. |
| Tìm cuộc thi | [Home](https://www.hustlyspace.com/) → tìm kiếm hoặc lọc theo trạng thái, thể loại, lĩnh vực, đơn vị tổ chức, đối tượng → mở thẻ chi tiết → xem thời gian, quy mô đội, các vòng. | Bộ đếm và hạn thay đổi theo thời gian. |
| Đăng ký và tìm đồng đội | Trên thẻ MIT $50K, Register → xác nhận chuyển trang → [đăng nhập với next=/](https://www.hustlyspace.com/auth/login?next=%2F). Find teammates → [khu vực ghép đội](https://www.hustlyspace.com/competition/9a2852c8-a876-4a7d-aa47-3ce5f9a909fe/pool). Team match khi là khách giữ đường dẫn về khu vực này. Apply to contest yêu cầu mở [trang của ban tổ chức](https://www.mit50kvn.org.vn/). | Chỉ ghi nhận đích điều hướng bên ngoài. Không suy ra đã nộp đơn hoặc không có đồng bộ. |
| Xin gia nhập | Trong khu vực ghép đội MIT, chọn Get to know để xem số chỗ, nhu cầu kỹ năng và thành viên. Khách thấy yêu cầu đăng nhập. Tài khoản đã đăng nhập thấy Request to join. | Không gửi yêu cầu, không tạo đội hoặc đăng ký thi thật. Chưa xác minh cách duyệt hoặc biểu mẫu tạo đội sau các nút có thể ghi dữ liệu. |
| Hoạt động cá nhân | [Your Activities](https://www.hustlyspace.com/your-activities) yêu cầu đăng nhập. Sau đăng nhập có hai thẻ Competitions và Projects. Trong Competitions You've Joined, HACK@HUSTLY hiện Ongoing. Mở chi tiết → thông báo đóng đơn → Follow in the pool → [My team](https://www.hustlyspace.com/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=myTeam) hoặc [Rounds & submit](https://www.hustlyspace.com/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=rounds). | Xác nhận được một trường hợp đã đăng ký. Không có căn cứ nói mọi tài khoản đều gặp lỗi hoặc có hiện tượng gán nhầm sự kiện giữa tài khoản. |
| Dự án ngoài cuộc thi | [Projects](https://www.hustlyspace.com/projects) → Apply → chọn vai trò, kỹ năng và lý do tùy chọn → Continue. Create Project khi chưa đăng nhập giữ đích tạo dự án. | Chỉ xem bước đầu. Bản mới tập trung vào đội gắn với cuộc thi. |

## Giao diện và bằng chứng

Bề mặt khảo sát gồm các thẻ sự kiện, hộp chi tiết, bảng đội và các thẻ hoạt động. Giao diện gốc dùng nút hành động và nhãn trạng thái riêng cho từng khu vực. Không có tài liệu thiết kế nội bộ, mã nguồn hoặc ngoại lệ được cung cấp. Phần sau tách dữ kiện trên giao diện khỏi ảnh hưởng dự đoán. Chưa có số liệu chuyển đổi hay kiểm thử người dùng để định lượng ảnh hưởng.

| Ưu tiên | [Sự thật có nguồn] Điều nhìn thấy | [Suy luận của tôi] Khó khăn có thể gặp | Thay đổi trong bản mới | Độ chắc chắn |
|---|---|---|---|---|
| 1 | Mục đã tham gia của [Your Activities](https://www.hustlyspace.com/your-activities) mở chi tiết với “Missed it?” dù [My team](https://www.hustlyspace.com/competition/1bc0393a-5b01-4608-9a4d-13d2ec9d479e/pool?tab=myTeam) xác nhận đăng ký và khóa danh sách. Cùng màn hình có “Not submitted” và “Not taking part in this round” cho Build Phase. | Thành viên có thể hiểu sai trạng thái đăng ký hoặc quyền tham gia vòng. Hai nhãn về vòng có thể phản ánh hai điều kiện khác nhau. Tôi không biết điều kiện nào đúng trong dữ liệu gốc. | My events chỉ lấy hồ sơ đã xác nhận, hiển thị biên nhận và trạng thái bài nộp. Tách hạn đăng ký khỏi hạn nộp bài. | Cao về nhãn, trung bình về ảnh hưởng. |
| 2 | Hai nút tạo tài khoản tại [Home](https://www.hustlyspace.com/) và [Welcome](https://www.hustlyspace.com/welcome) đều mở [Login account](https://www.hustlyspace.com/auth/login). | Người dùng mới phải tìm thêm nút chuyển chế độ. | Dùng một luồng email → OTP. Sau xác thực tiếp tục đúng hành động đang làm. | Cao về bước phát sinh. |
| 3 | Trên [thẻ MIT của Home](https://www.hustlyspace.com/), Register giữ đích trang chủ trong URL đăng nhập. Tại [khu vực ghép đội](https://www.hustlyspace.com/competition/9a2852c8-a876-4a7d-aa47-3ce5f9a909fe/pool), Team match giữ đích cụ thể và Apply to contest dẫn ra ngoài. | Có rủi ro mất ngữ cảnh hoặc nhầm ghép đội với nộp đơn. URL chưa đủ để kết luận điều hướng sau đăng nhập chắc chắn sai. | Giữ mã cuộc thi và bước hiện tại, ghi rõ mục bên ngoài, không tự đánh dấu đăng ký khi lưu hay mở liên kết. | Cao về đích, trung bình về rủi ro. |

**Một điểm cần rà soát về dữ liệu.** [Welcome](https://www.hustlyspace.com/welcome) vẫn gắn nhãn mở và còn 23 ngày cho Vietnam AI Innovation trong khi ngày kết thúc ghi 19/07/2026, trước ngày khảo sát. Đây là mâu thuẫn hiển thị tại thời điểm khảo sát. Tôi không biết thời hạn thực tế do ban tổ chức quy định. Bản mới tính trạng thái và số ngày từ cùng một mốc, kiểm tra lại ở máy chủ.

## Quyết định của bản thử nghiệm

**[Ý kiến/giả định thiết kế]** Giữ tiếng Anh theo giao diện đã khảo sát. Dùng 12 cuộc thi giả lập và một liên kết ngoài có nguồn. Hồ sơ được gắn với email đã xác thực trong chế độ SMTP. Ở chế độ thử, không có bằng chứng sở hữu email. Không dùng địa chỉ thật.

- **Explore** ưu tiên thể loại mà người dùng chọn trong My account. Khi chưa chọn sở thích, hiển thị theo thứ tự mẫu. Đây là quy tắc xếp hạng có thể kiểm tra, chưa đo chất lượng đề xuất.
- **Saved** dành cho dấu trang cá nhân. **My teams** dành cho đội đang lập, yêu cầu chờ và đội đã đăng ký. **My events** chỉ nhận hồ sơ khi cá nhân hoặc trưởng đội xác nhận. Mọi thành viên của cùng đội nhận cùng biên nhận.
- Mỗi tài khoản có tối đa một chỗ trong một cuộc thi. Mã mời chỉ dùng được cho đúng sự kiện. Trưởng đội xác nhận danh sách và nộp liên kết dự án. Một vòng nộp bài minh họa, chưa triển khai xét duyệt nhiều vòng.
- [Kiểm thử máy chủ](test/workflows.test.js) và [kiểm thử trình duyệt](test/browser.js) dùng dữ liệu riêng. Các kết quả kiểm thử đánh giá bản mới, không chứng minh hệ thống gốc có lỗi kỹ thuật tương ứng.
