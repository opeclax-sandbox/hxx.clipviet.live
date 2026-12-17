# HXX.com — Tài liệu dự án và hướng dẫn vận hành

> Phiên bản tài liệu: 1.0  
> Ngày cập nhật: 12/12/2026  
> Repository: `opeclax-sandbox/hxx.clipviet.live`  
> Website/Production domain đã cấu hình trên Vercel: `hxx-4rtmjp7z8r-3698.vercel.app`  
> Mục tiêu sản phẩm theo yêu cầu chủ dự án: nền tảng nội dung người lớn 18+, cho phép xem thông tin phim, preview/trailer và phát video trực tiếp trên trang `hxx.com`.

---

## 1. Tổng quan và phạm vi sản phẩm

HXX.com được định hướng là website nội dung người lớn chỉ dành cho người trưởng thành (18+). Trải nghiệm cốt lõi:

1. Khám phá danh mục phim và nội dung.
2. Mở trang chi tiết phim với poster, tiêu đề, mô tả, thời lượng, thể loại và thông tin phân loại.
3. Xem preview/trailer trước khi quyết định xem nội dung đầy đủ.
4. Phát video trực tiếp trong trình phát nhúng trên website, không bắt buộc chuyển sang một trang phát bên ngoài.
5. Hỗ trợ giao diện tương thích điện thoại, máy tính bảng và máy tính.
6. Có cơ chế quản trị nội dung, kiểm duyệt, xử lý báo cáo và yêu cầu gỡ nội dung.

**Lưu ý về trạng thái triển khai:** lần kiểm tra repository dùng để soạn tài liệu chỉ xác nhận README hiện có nội dung tiêu đề `hxx.com`; chưa có đủ mã nguồn/cấu hình để xác nhận framework, database, API, hệ thống lưu trữ video, đăng nhập, thanh toán, xác minh tuổi hay player đã được triển khai. Vì vậy, các mục kiến trúc bên dưới là đặc tả/khuyến nghị triển khai, không phải tuyên bố rằng tính năng đã hoạt động.

## 2. Người dùng và quy tắc truy cập

- Chỉ phục vụ người từ đủ 18 tuổi hoặc độ tuổi trưởng thành cao hơn theo luật tại nơi truy cập.
- Không nhắm mục tiêu, quảng cáo hoặc cá nhân hóa nội dung cho trẻ vị thành niên.
- Hiển thị thông báo nội dung người lớn trước khi truy cập khu vực có nội dung giới hạn.
- Không coi nút “Tôi đã đủ 18 tuổi” đơn thuần là giải pháp xác minh tuổi đáng tin cậy ở các khu vực yêu cầu age assurance. Cần chọn nhà cung cấp xác minh tuổi phù hợp pháp luật, tối thiểu hóa dữ liệu và không lưu giấy tờ tùy thân nếu không thật sự cần.
- Chặn truy cập theo khu vực nếu luật địa phương yêu cầu hoặc nếu nền tảng chưa đáp ứng nghĩa vụ pháp lý tại khu vực đó.
- Có trang Điều khoản sử dụng, Chính sách quyền riêng tư, Quy tắc nội dung, Chính sách cookie và quy trình khiếu nại/gỡ bỏ.

## 3. Luồng trải nghiệm người xem

### 3.1 Trang chủ / danh sách phim

Mỗi thẻ nội dung nên có:
- Poster/thumbnail được cấp quyền sử dụng.
- Tên phim và mô tả ngắn.
- Thể loại, thời lượng, ngày phát hành (nếu có).
- Nhãn nội dung và cảnh báo phù hợp.
- Nút mở trang chi tiết hoặc xem preview.

Không tự động phát âm thanh/video khi người dùng chưa tương tác. Không dùng thumbnail gây hiểu nhầm về nội dung thực tế.

### 3.2 Trang chi tiết phim

Nên hiển thị:
- Tiêu đề, poster và mô tả.
- Thông tin thời lượng, ngôn ngữ, phụ đề, thể loại.
- Nguồn sở hữu/quyền phân phối và mã nội dung nội bộ.
- Nút **Xem preview** và **Phát phim** (nếu người xem có quyền).
- Thông tin cảnh báo nội dung, báo cáo nội dung và liên kết chính sách.

### 3.3 Preview / trailer

- Preview là tài sản riêng, có thời lượng và quyền phát riêng.
- Chỉ dùng đoạn preview đã được cấp phép; không tự ý cắt hoặc tái phân phối nội dung của bên thứ ba.
- Có thể dùng chất lượng/bitrate thấp hơn video đầy đủ để giảm tải.
- Kết thúc preview cần đưa người xem về trang chi tiết hoặc cho phép phát lại.
- Không để URL tệp gốc công khai nếu cần giới hạn quyền truy cập.

### 3.4 Phát video trực tiếp trên HXX.com

Trình phát cần:
- Phát ngay trong trang phim (HTML5 video player hoặc player tương thích HLS/DASH).
- Hỗ trợ adaptive bitrate để tự điều chỉnh chất lượng theo băng thông.
- Có điều khiển phát/tạm dừng, tua, âm lượng, toàn màn hình, phụ đề và chọn chất lượng.
- Hỗ trợ tiếp tục xem khi phù hợp và tôn trọng lựa chọn người dùng.
- Có trạng thái lỗi rõ ràng khi video không khả dụng, quyền truy cập hết hạn hoặc mạng yếu.
- Trên iOS/Safari, kiểm thử HLS và hành vi toàn màn hình; trên Android/Chrome, kiểm thử HLS qua player tương thích.
- Không giả lập nút phát nếu chưa có URL stream hợp lệ.

**Khuyến nghị kỹ thuật:** mã hóa video thành HLS (playlist `.m3u8` và các segment), tạo nhiều rendition (ví dụ 360p/480p/720p/1080p tùy nguồn), lưu trên object storage và phân phối qua CDN. Dùng signed URL/cookie thời hạn ngắn nếu nội dung cần bảo vệ. Hỗ trợ HTTP Range khi dùng MP4 progressive download. Không đưa secret key hoặc storage credentials vào frontend.

## 4. Kiến trúc tham chiếu

Một kiến trúc triển khai phù hợp có thể gồm:

1. **Frontend:** giao diện trang chủ, tìm kiếm, chi tiết phim, preview, player và trang tài khoản.
2. **Backend/API:** danh mục, metadata phim, quyền xem, lịch sử xem, báo cáo nội dung và quản trị.
3. **Database:** người dùng, phim, thể loại, quyền sở hữu, giấy phép, trạng thái kiểm duyệt, lượt xem và giao dịch (nếu có).
4. **Object storage:** poster, trailer, video master và các rendition đã mã hóa.
5. **Transcoding pipeline:** xử lý upload, kiểm tra file, mã hóa HLS/DASH, tạo thumbnail và phụ đề.
6. **CDN:** phân phối poster, preview và stream đến người xem.
7. **Identity & age assurance:** xác thực tài khoản và xác minh độ tuổi phù hợp luật.
8. **Admin console:** quản lý phim, quyền phân phối, người dùng, báo cáo và nhật ký kiểm toán.
9. **Observability:** log, metrics, cảnh báo lỗi player, lỗi API và tình trạng pipeline.

Đây là sơ đồ định hướng. Chưa xác minh repository hiện đang sử dụng dịch vụ hoặc công nghệ cụ thể nào trong các nhóm trên.

## 5. Mô hình dữ liệu gợi ý

| Thực thể | Trường dữ liệu chính |
|---|---|
| Movie | id, slug, title, synopsis, duration, release_date, status |
| MediaAsset | id, movie_id, type (poster/preview/master/stream), storage_key, checksum |
| StreamVariant | asset_id, protocol, resolution, bitrate, playlist_key |
| Genre | id, name, slug |
| MovieGenre | movie_id, genre_id |
| License | movie_id, rights_holder, territory, valid_from, valid_until, evidence_ref |
| PerformerConsent | content_id, verification_status, consent_record_ref, reviewed_at |
| AgeCheck | user_id/session_id, provider, result, checked_at, retention_policy |
| User | id, email/phone (nếu cần), status, created_at |
| WatchEvent | user_id/session_id, movie_id, position, event_time |
| Report | content_id, reporter, reason, status, resolution |
| AuditLog | actor, action, target, timestamp, request_id |

Không lưu dữ liệu nhạy cảm quá mức cần thiết. Tách metadata hiển thị công khai khỏi dữ liệu nội bộ, giấy tờ và bằng chứng pháp lý có kiểm soát truy cập.

## 6. Quy trình nhập và xuất bản nội dung

1. Quản trị viên tạo bản ghi phim ở trạng thái Draft.
2. Tải poster, preview và video master qua kênh upload được bảo vệ.
3. Backend kiểm tra định dạng, dung lượng, checksum và quét mã độc.
4. Xác minh quyền sở hữu/quyền phân phối, giấy phép theo lãnh thổ và thời hạn.
5. Xác minh tất cả người xuất hiện trong nội dung đều là người trưởng thành tại thời điểm ghi hình, có giấy tờ xác minh tuổi và sự đồng thuận hợp lệ; lưu hồ sơ an toàn, hạn chế người được xem.
6. Kiểm duyệt nội dung theo luật và chính sách nền tảng; cấm tuyệt đối nội dung liên quan người chưa thành niên, không có sự đồng thuận, xâm hại, cưỡng ép hoặc nội dung bị cấm theo pháp luật.
7. Chạy transcoding, tạo preview, playlist và các mức chất lượng.
8. Kiểm thử phát trên iOS, Android và desktop.
9. Người có quyền duyệt chuyển trạng thái sang Published.
10. Theo dõi lỗi phát, báo cáo và ngày hết hạn giấy phép; tự động ẩn nội dung khi giấy phép hết hạn hoặc có yêu cầu gỡ hợp lệ.

## 7. Quản trị, an toàn và tuân thủ

Các yêu cầu tối thiểu trước khi mở công khai:
- Quy trình xác minh tuổi và chặn trẻ vị thành niên phù hợp pháp luật từng thị trường.
- Chỉ đăng nội dung có quyền phân phối rõ ràng.
- Hồ sơ xác minh tuổi và sự đồng thuận của người biểu diễn được bảo vệ, có thời hạn lưu trữ và phân quyền.
- Cơ chế báo cáo nội dung, xử lý khiếu nại, yêu cầu gỡ bỏ và kháng nghị.
- Quy trình phản ứng nhanh với nội dung không có sự đồng thuận hoặc nghi ngờ vi phạm.
- Không cho phép upload ẩn danh trực tiếp lên khu vực xuất bản.
- Rate limit, chống bot, chống dò URL stream và kiểm soát truy cập quản trị.
- TLS, mã hóa dữ liệu nhạy cảm, quản lý secret ở server-side, sao lưu và kiểm thử khôi phục.
- Chính sách bảo mật không tiết lộ lịch sử xem hoặc thông tin nhạy cảm của người dùng.
- Kiểm tra nghĩa vụ pháp lý về nội dung người lớn, quyền riêng tư, dữ liệu cá nhân, quảng cáo, thanh toán và lưu trữ tại từng quốc gia trước khi phát hành.

## 8. Triển khai hiện tại và quy trình cập nhật

Thông tin đã xác nhận trong quá trình triển khai:
- GitHub repository: `websitexcode/hxx.com`.
- Nhánh được kiểm thử: `main`.
- Vercel project: `hxx`.
- Production deployment đã có trạng thái READY.
- Đã kiểm thử luồng Git auto-deploy bằng commit trên `main`; Vercel tự tạo deployment Production và đạt READY.
- SSO protection đang bật; người truy cập có thể cần xác thực theo cấu hình bảo vệ hiện tại.

Quy trình cập nhật:
1. Tạo thay đổi trong nhánh làm việc.
2. Kiểm tra diff, secrets và dữ liệu nhạy cảm; không commit file media hoặc secret.
3. Chạy lint/test/build phù hợp với framework thực tế của repository.
4. Tạo pull request hoặc commit đã được duyệt lên `main`.
5. Vercel tự động tạo deployment từ Git.
6. Kiểm tra build log, trạng thái READY và kiểm thử smoke test.
7. Chỉ thông báo phát hành hoàn tất sau khi kiểm tra URL, trang phim, preview, player và các luồng quyền truy cập.

**Chưa xác nhận:** framework/build command, biến môi trường, database, domain `hxx.com` đã gắn chính thức hay chưa, player, pipeline transcoding, CDN, đăng nhập, age assurance, thanh toán và admin console. Cần kiểm tra cấu hình thực tế trước khi đưa hướng dẫn thao tác cụ thể cho các mục này.

## 9. Checklist kiểm thử trước phát hành

### Truy cập và độ tuổi
- [ ] Người chưa được xác minh tuổi không thể truy cập nội dung bị giới hạn.
- [ ] Luồng age assurance hoạt động trên thiết bị di động và desktop.
- [ ] Khu vực bị hạn chế được chặn đúng theo chính sách pháp lý.

### Danh mục và chi tiết
- [ ] Trang chủ tải đúng dữ liệu.
- [ ] Tìm kiếm, lọc thể loại và phân trang hoạt động.
- [ ] Trang chi tiết hiển thị metadata và cảnh báo chính xác.
- [ ] Nội dung Draft/Blocked/Expired không xuất hiện công khai.

### Preview và player
- [ ] Preview phát trực tiếp trong trang.
- [ ] Phim đầy đủ chỉ phát khi người dùng đủ điều kiện và có quyền.
- [ ] HLS/DASH chọn bitrate phù hợp.
- [ ] Tua, âm lượng, phụ đề, toàn màn hình hoạt động.
- [ ] Kiểm thử mạng chậm, mất mạng, URL hết hạn và video lỗi.
- [ ] Không lộ URL gốc hoặc secret storage trong frontend/log.

### Quản trị và tuân thủ
- [ ] Chỉ quản trị viên được phép xuất bản.
- [ ] Hồ sơ quyền phân phối và consent được kiểm tra trước xuất bản.
- [ ] Báo cáo nội dung và quy trình gỡ bỏ hoạt động.
- [ ] Audit log ghi nhận thao tác quan trọng.
- [ ] Sao lưu và khôi phục đã được thử nghiệm.

### Vận hành
- [ ] Git push tạo deployment đúng nhánh.
- [ ] Build đạt READY.
- [ ] Có giám sát lỗi API/player và cảnh báo.
- [ ] Có kế hoạch rollback khi bản mới lỗi.

## 10. Sự cố thường gặp

| Hiện tượng | Nguyên nhân cần kiểm tra |
|---|---|
| Trang không mở | Domain, SSO, deployment state, DNS, middleware |
| Trang phim trống | API, database, quyền truy cập, trạng thái nội dung |
| Preview không phát | URL asset, CORS, MIME type, codec, signed URL |
| Video quay vòng liên tục | HLS playlist/segment, CDN, bitrate, mạng |
| iPhone không phát | HLS compatibility, codec, autoplay policy, HTTPS |
| Video báo 403 | Signed URL hết hạn, cookie, quyền xem, CORS |
| Deploy lỗi | Build command, dependency, environment variables, build logs |

## 11. Các giai đoạn đề xuất

- **Giai đoạn A — Xác minh nền tảng:** kiểm kê source, framework, API, database, domain, SSO và môi trường.
- **Giai đoạn B — Nội dung:** schema phim, upload an toàn, poster, preview, quyền phân phối và kiểm duyệt.
- **Giai đoạn C — Playback:** transcoding, HLS/DASH, CDN, signed playback và player responsive.
- **Giai đoạn D — 18+ compliance:** age assurance, consent/rights records, báo cáo và quy trình gỡ bỏ.
- **Giai đoạn E — Phát hành:** QA đa thiết bị, tải thử, bảo mật, giám sát và rollback.

## 12. Nguyên tắc không được bỏ qua

1. Không đăng hoặc phân phối nội dung có người chưa thành niên, không có sự đồng thuận hoặc không có quyền hợp pháp.
2. Không coi một hộp xác nhận tuổi là thay thế đầy đủ cho age assurance khi luật yêu cầu xác minh mạnh hơn.
3. Không phát video trả phí/giới hạn bằng URL công khai không kiểm soát.
4. Không lưu giấy tờ định danh hoặc hồ sơ nhạy cảm trong frontend, repository hay log.
5. Không tuyên bố tính năng đã hoạt động khi chưa kiểm thử trên production.

---

**Kết luận:** HXX.com được định hướng là nền tảng xem nội dung 18+ với preview và phát video ngay trên website. Tài liệu này ghi rõ phần đã xác nhận về GitHub/Vercel và tách biệt các phần kiến trúc cần triển khai/kiểm chứng tiếp theo, để tránh nhầm lẫn giữa định hướng sản phẩm và tính năng đang chạy thực tế.
