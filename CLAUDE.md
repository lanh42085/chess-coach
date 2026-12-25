# Web học và chơi cờ vua — "Huấn luyện viên cờ cá nhân"

## Bối cảnh
- Web app học và chơi cờ vua, định vị là huấn luyện viên cờ cá nhân.
- Khác biệt so với chess.com: review ván có giải thích VÌ SAO, và biến lỗi của
  người chơi thành bài tập riêng cho họ.
- Vòng lặp cốt lõi: chơi -> review có giải thích -> ghi điểm yếu -> bài tập đúng
  điểm yếu -> chơi lại.
- Chủ dự án làm một mình, mới học làm web, có nền Python và SQL.

## Quyết định đã chốt (không đề xuất lại)
- Người dùng: cả người mới học lẫn người đã chơi. Màn hình đầu có 3 ô
  (chốt 24/12/2026): ô "Play chess" ở trên (chơi với người, chơi với máy);
  bên dưới là "Chess coach" gồm 2 ô: người mới (/learn) và người đã chơi
  (/coach: review ván đã chơi ở đây hoặc import, và bài tập). Mục chưa làm
  thì hiện nhãn "Coming soon".
- Mã nguồn mở, giấy phép GPL-3.0, repo công khai trên GitHub.
- Stack: Next.js (App Router) + TypeScript, chessground, chess.js,
  Stockfish bản WebAssembly chạy trong Web Worker, Neon (Postgres thuần,
  thay cho Supabase từ 23/12/2026 vì gói miễn phí rộng hơn), Vercel.
- Mọi truy vấn DB đi qua máy chủ (route handler / server action); quyền truy
  cập kiểm tra trong code máy chủ, không gọi DB thẳng từ trình duyệt.
- Giải thích nước đi (sửa 26/12/2026): nước nào quy tắc và engine của app
  giải thích được thì dùng lời đó, LLM chỉ DIỄN ĐẠT lại, không tự tính cờ.
  Riêng nước yếu mà quy tắc không tìm ra lý do thì LLM được nhìn thế cờ và
  dòng engine để tự nêu LÝ DO; engine vẫn là trọng tài (LLM không được đổi
  phán quyết hay đề xuất nước khác) và giao diện ghi rõ AI có thể sai.
  Gọi LLM qua route phía máy chủ, khóa API nằm trong biến môi trường.
- Tên dự án và repo: chess-coach.
- Ngôn ngữ sản phẩm giai đoạn 1: chỉ tiếng Anh (giao diện, lời giải thích,
  nội dung bài học). Chữ giao diện gom vào một chỗ để sau thêm ngôn ngữ khác.
  Trao đổi với chủ dự án vẫn bằng tiếng Việt.
- Giao diện giai đoạn 1 ưu tiên máy tính; điện thoại để sau.
- Đăng nhập bằng Neon Auth (Google hoặc email). Khách chưa đăng nhập vẫn chơi
  và review được, dữ liệu lưu tạm trong trình duyệt, đăng nhập thì đẩy lên DB.
  Điểm yếu và bài tập cá nhân chỉ có khi đã đăng nhập.
- DB: 1 project Neon (vùng Singapore), nhánh production (chạy thật) và nhánh
  dev (thử, dùng ở máy). Mỗi nhánh có người dùng Neon Auth riêng. Không Docker.
  Thay đổi lược đồ viết thành file SQL trong db/migrations, chạy bằng
  `npm run db:migrate`.
- LLM: Claude Sonnet 5.6 (model id claude-sonnet-5-6), chốt 25/12/2026 thay
  cho Haiku 5.5: so sánh trên 30 nước (scripts/wording) cho thấy Haiku hay
  thêm chi tiết cờ không có trong ghi chú. Chỉ gọi LLM cho nước có lỗi; nước
  ổn giữ câu mẫu. Phần nêu lý do dùng Claude Opus 5.6 (claude-opus-5-6): thử
  trên 17 nước, Opus sai 1 câu, Sonnet sai 2. Tối đa 40 lần gọi mỗi ngày mỗi
  tài khoản.
- Sách nền (chốt 24/12/2026): Learning Chess Step 1-6 (sách bài tập) làm khung
  chủ đề và thứ tự; Silman's Complete Endgame Course làm khung tàn cuộc theo
  elo; Bobby Fischer Teaches Chess cho chiếu hết và cách dạy từng bước nhỏ.
  Kết quả đọc nằm ở content/exercise-specs.md và
  content/explanation-principles.md. Bộ Steps gần như không dạy khai cuộc.
- Thư mục sách tên thật là "Sách/"; .gitignore ghi cả "Sách/" và "sach/".
- Thiết kế dữ liệu có sẵn vai trò "coach" và trường "assigned_by" cho bài tập,
  dù giai đoạn này chưa dùng.

## Phạm vi giai đoạn 1 (làm lần lượt, mỗi mốc phải chạy được)
- M1. Khung dự án, deploy được lên Vercel, có LICENSE và README.
- M2. Bàn cờ đi quân đúng luật, danh sách nước đi, tua tới lui.
- M3. Nhập ván: dán PGN, hoặc lấy ván gần đây theo tên tài khoản
  chess.com / Lichess qua API công khai.
- M4. Stockfish chấm từng nước, biểu đồ thế trận, phân loại nước đi theo mức
  tụt xác suất thắng.
- M5. Giải thích cho MỌI nước khi người chơi chọn nước đó (chốt 24/12/2026,
  thay cho "3-6 nước then chốt"), chia theo khai cuộc, trung cuộc, tàn cuộc;
  mỗi lỗi gắn một tag trong content/explanation-principles.md.
- M6. Chơi với máy, nhiều mức từ thấp đến cao, xong ván thì review ngay.
- M7. Lộ trình nhập môn ngắn cho người mới (nội dung trong content/).
- Chưa làm: thanh toán, app mobile. Đấu online với người (ghép trận) để
  giai đoạn 2; trang /play đã có ô giữ chỗ.

## Nguồn dữ liệu mở (kiểm tra tài liệu chính thức trước khi dùng)
- Kho bài tập Lichess (database.lichess.org): thế cờ, lời giải, độ khó, chủ đề.
- API xuất ván của Lichess và API công khai của chess.com.
- Bảng tra tàn cuộc Syzygy qua API của Lichess.
- Chess Fundamentals (Capablanca), bản Project Gutenberg số 33870.

## Quy tắc nội dung
- Thư mục sách (đã mua) không bao giờ vào repo: nằm trong .gitignore từ M1.
- Sách là nền kiến thức: được dùng khái niệm, phương pháp giảng, thứ tự dạy,
  độ khó tăng dần và các LOẠI bài tập của từng chủ đề.
- Từ sách, lập file content/exercise-specs.md mô tả mỗi chủ đề cần loại bài
  nào, độ khó nào, số lượng bao nhiêu (viết bằng lời của mình).
- Thế cờ bài tập lấy từ kho Lichess theo chủ đề và độ khó khớp với spec.
  Loại bài không có trong kho thì sinh thế cờ mới, kiểm tra bằng engine.
- Không đưa vào repo: lời văn của sách (kể cả bản dịch sát), sơ đồ, và các
  thế cờ bài tập lấy trực tiếp từ sách.

## Cách làm việc
- Trả lời bằng tiếng Việt, ngắn gọn, đúng trọng tâm.
- Chỗ nào chưa rõ thì hỏi, không tự suy diễn.
- Mỗi lần chỉ làm một mốc nhỏ. Trước khi code, nêu kế hoạch và danh sách
  file sẽ tạo hoặc sửa, chờ chủ dự án đồng ý.
- Khi có lỗi: giải thích nguyên nhân và cách sửa trước, được duyệt rồi mới sửa.
- Làm xong mốc nào thì tự chạy thử, báo cáo kết quả và vấn đề còn tồn tại.
- Giải thích ngắn gọn phần code mới để chủ dự án học được.
