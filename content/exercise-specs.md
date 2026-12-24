# Exercise specs — khung bài tập theo trình độ

File này mô tả, bằng lời của dự án, mỗi trình độ cần **chủ đề nào, loại bài nào,
độ sâu bao nhiêu, số lượng bao nhiêu**. Nó không chứa thế cờ, lời giải hay lời
văn của sách. Thế cờ thật sẽ lấy từ kho bài tập Lichess (hoặc sinh mới rồi
kiểm tra bằng engine) sao cho khớp với spec.

## Nguồn và mức độ tin cậy

Khung được rút ra sau khi đọc các sách chủ dự án đã mua (24/12/2026):

| Nguồn | Dùng cho | Đã đọc tới đâu |
|---|---|---|
| Learning Chess, sách bài tập Step 1 | chủ đề, thứ tự | toàn bộ chữ; không xem được sơ đồ |
| Learning Chess, sách bài tập Step 2, 3 | chủ đề, thứ tự, loại bài | mọi trang (3 tiêu đề trang bị sót) |
| Learning Chess, sách bài tập Step 4, 5, 6 | chủ đề, thứ tự, loại bài | tiêu đề mọi trang, xem kỹ khoảng 10 trang mỗi cuốn |
| Bobby Fischer Teaches Chess | chiếu hết, cách dạy từng bước nhỏ | khoảng 100 / 345 trang |
| Silman's Complete Endgame Course | tàn cuộc theo elo | mục lục, mở đầu và tổng kết từng phần |

Hệ quả: thứ tự chủ đề và loại bài là đáng tin; nhận xét về độ khó của từng
trang cụ thể là ước lượng. Sách Steps ở đây đều là **sách bài tập**, gần như
không có lời giảng, nên lời giảng của dự án phải tự viết.

Chưa kiểm tra: tên chủ đề trong kho Lichess (cột "Lichess theme") ghi theo trí
nhớ, phải đối chiếu tài liệu chính thức của Lichess trước khi dùng.

## Bốn bậc trình độ của dự án

Đây là cách chia của dự án (đề xuất), ghép từ thứ tự của Steps và cách chia
theo elo của Silman.

| Bậc | Elo ước chừng | Tương ứng | Một bài điển hình |
|---|---|---|---|
| A. Nhập môn | dưới 1000 | Step 1-2, Silman phần 1 | 1 nước, tối đa 3 nửa nước |
| B. Cơ bản | 1000-1399 | Step 3, Silman phần 2-3 | 3 nửa nước, đôi khi 5 |
| C. Trung bình | 1400-1799 | Step 4-5, Silman phần 4-5 | có nước chuẩn bị, 2-4 nước |
| D. Khá | 1800 trở lên | Step 6, Silman phần 6-7 | 3-6 nước, thế cờ đầy quân |

## Các loại bài (dùng chung cho mọi bậc)

| Mã | Loại bài | Người học phải làm gì |
|---|---|---|
| `find-move` | Tìm nước thắng, có ghi tên chủ đề | đi 1 nước hoặc 1 chuỗi nước |
| `mix` | Như trên nhưng giấu tên chủ đề | đi 1 nước hoặc 1 chuỗi nước |
| `prep-move` | Đòn chưa có sẵn: tìm nước chuẩn bị rồi ra đòn | chuỗi 2-4 nước |
| `defend` | Tìm nước duy nhất cứu thế cờ | 1 nước |
| `threat` | Nói đối thủ đang đe dọa gì, rồi đáp lại | chọn + 1 nước |
| `yes-no` | Có chiếu hết / có giữ được / đổi quân này có đúng không | chọn, nếu có thì đi nước |
| `choice` | Chọn 1 trong 3 nước ứng viên | chọn |
| `count` | Đếm quân tấn công và quân bảo vệ một ô | số, rồi nước đi |
| `mark` | Đánh dấu ô (ô an toàn, ô then chốt) | bấm ô |
| `save-draw` | Thế xấu: tìm đường hòa | 1 nước hoặc chuỗi |
| `plan` | Không có đòn: chọn nước cải thiện thế cờ | chọn hoặc 1 nước |

Nguyên tắc trình bày bài (học từ cách dạy từng bước nhỏ): mỗi màn hình một
quyết định; có cả bài mà đáp án là "không có đòn"; sai thì chỉ ra nước bác bỏ;
trong một chủ đề đi từ có gợi ý đến không gợi ý; cùng một mô-típ luyện ở cả
vai tấn công lẫn phòng thủ; chủ đề cũ quay lại trong các bài `mix`.

## Bậc A. Nhập môn (dưới 1000)

Mục tiêu: nhìn thấy quân nào đang bị tấn công, đếm đúng, chiếu hết 1-2 nước.

| Chủ đề | Tag | Loại bài | Độ sâu | Số bài | Lichess theme |
|---|---|---|---|---|---|
| Ăn quân không được bảo vệ | `hanging-piece` | find-move, mix | 1 nước | 60 | hangingPiece |
| Bốn cách đáp một đe dọa (chạy, bảo vệ, ăn, chắn) | `answer-threat` | defend | 1 nước | 60 | sinh mới |
| Đếm tấn công và bảo vệ | `count-attackers` | count | 1 nước | 40 | sinh mới |
| Đổi quân có lợi theo giá trị | `good-trade` | find-move | 1 nước | 30 | sinh mới |
| Chiếu và ba cách thoát chiếu | `escape-check` | defend, yes-no | 1 nước | 30 | sinh mới |
| Chiếu hết 1 nước | `mate-in-1` | find-move, yes-no | 1 nước | 120 | mateIn1 |
| Chiếu hết, pát hay còn chơi | `stalemate-aware` | yes-no | 1 nước | 20 | sinh mới |
| Đòn đôi (hậu trước, rồi mã, rồi quân khác) | `fork` | find-move | 3 nửa nước | 120 | fork |
| Ghim | `pin` | find-move | 3 nửa nước | 50 | pin |
| Loại quân bảo vệ (ăn, đuổi, dụ) để thắng quân | `remove-defender` | find-move | 2 nước | 50 | capturingDefender, deflection |
| Tấn công mở | `discovered-attack` | find-move | 3 nửa nước | 50 | discoveredAttack |
| Chiếu hết 2 nước | `mate-in-2` | find-move | 3 nửa nước | 60 | mateIn2 |
| Phòng thủ trước chiếu hết | `defend-mate` | defend, yes-no | 1 nước | 30 | defensiveMove |
| Ba quy tắc khai cuộc | `opening-rules` | choice | 1 nước | 20 | sinh mới |
| Chiếu hết bằng hậu hoặc xe với vua trơ trọi | `basic-mates` | find-move (chơi với máy) | cả chuỗi | 10 | sinh mới |

## Bậc B. Cơ bản (1000-1399)

Mục tiêu: không tin nước đầu tiên thấy hay; hỏi "đối thủ đe dọa gì"; ghép hai
mô-típ; tàn cuộc tốt đầu tiên.

| Chủ đề | Tag | Loại bài | Độ sâu | Số bài | Lichess theme |
|---|---|---|---|---|---|
| Chiếu mở và chiếu đôi | `double-check` | find-move | 3 nửa nước | 30 | doubleCheck |
| Tấn công quân bị ghim | `attack-pinned` | find-move | 1-2 nước | 30 | pin |
| Quân bị ghim không bảo vệ được gì | `pinned-defender` | find-move | 2 nước | 40 | pin |
| Thí quân mở đường tới vua rồi chiếu hết | `mate-access` | find-move | 2 nước | 40 | mateIn2, sacrifice |
| Loại quân bảo vệ rồi chiếu hết | `remove-defender-mate` | find-move | 2 nước | 40 | deflection, mateIn2 |
| Hàng cuối yếu | `back-rank` | find-move, count, defend | 1-2 nước | 50 | backRankMate |
| Xiên (qua vua hoặc qua quân giá trị hơn) | `skewer` | find-move | 3 nửa nước | 30 | skewer, xRayAttack |
| Bắt quân hết ô chạy | `trapped-piece` | find-move | 1-2 nước | 30 | trappedPiece |
| Đòn trông hay nhưng sai | `temptation` | yes-no, find-move | 3 nửa nước | 30 | sinh mới |
| Nhận ra đe dọa của đối thủ | `see-threat` | threat | 1 nước | 40 | sinh mới |
| Phòng thủ trước đòn đôi, trước ghim | `defend-tactic` | defend | 1 nước | 40 | defensiveMove |
| Cứu ván bằng chiếu vĩnh viễn hoặc pát | `draw-resource` | save-draw | 1-3 nước | 30 | sinh mới |
| Ô vuông của tốt | `pawn-square` | yes-no, find-move | theo quy tắc | 20 | pawnEndgame |
| Ô then chốt, đối mặt vua | `key-squares` | mark, find-move | 3-5 nửa nước | 40 | pawnEndgame |
| Vua ra trận ở tàn cuộc | `active-king` | plan | 1 nước | 20 | sinh mới |
| Làm hỏng cấu trúc tốt của đối thủ | `pawn-structure` | plan | 1 nước | 15 | sinh mới |

## Bậc C. Trung bình (1400-1799)

Mục tiêu: "đòn chưa được thì nước nào làm cho nó được?"; tấn công vua có trình
tự; kỹ thuật tàn cuộc đếm từng nhịp.

| Chủ đề | Tag | Loại bài | Độ sâu | Số bài | Lichess theme |
|---|---|---|---|---|---|
| Nước chuẩn bị cho đòn đôi: dụ, loại bảo vệ, đuổi, nhắm, dọn đường | `prep-fork` | prep-move | 2-3 nước | 100 | attraction, clearance, fork |
| Nước chuẩn bị cho ghim và tấn công mở | `prep-pin`, `prep-discovery` | prep-move | 2-4 nước | 70 | pin, discoveredAttack |
| Chắn đường quân bảo vệ | `interference` | find-move | 2 nước | 25 | interference |
| Ép quân địch chiếm ô chạy của vua mình | `self-block` | find-move | 2-4 nước | 25 | smotheredMate |
| Thí quân kéo vua vào lưới chiếu | `king-magnet` | find-move | 2-4 nước | 25 | attraction, sacrifice |
| Tấn công vua đã nhập thành: thêm quân, mở đường, loại bảo vệ, kết thúc | `king-attack` | find-move | 2-5 nước | 90 | kingsideAttack |
| Hình chiếu hết theo cặp quân | `mate-patterns` | find-move | 1-3 nước | 40 | mateIn2, mateIn3 |
| Xe ở hàng 7 | `seventh-rank` | find-move, plan | 2-4 nước | 35 | sinh mới |
| Phòng thủ: trước chiếu hết, trước tốt thông, trước đe dọa | `defend-only-move` | defend | 1-2 nước | 40 | defensiveMove |
| Ô mạnh, cột mở | `outpost`, `open-file` | plan | 1-2 nước | 25 | sinh mới |
| Hơn thời gian thì mở thế cờ | `use-lead` | plan | 1-2 nước | 15 | sinh mới |
| Tốt thông: tạo, đẩy, chặn | `passed-pawn` | find-move, defend | 2-4 nước | 50 | advancedPawn, promotion |
| Đột phá tốt, chạy đua tốt | `breakthrough`, `pawn-race` | find-move, yes-no | 3-6 nước | 50 | pawnEndgame |
| Tàn cuộc tốt: tốt thông xa, nước dự trữ, zugzwang | `pawn-ending-plan` | plan, find-move | vài nước | 30 | pawnEndgame, zugzwang |
| Hậu chống tốt sắp phong; xe chống tốt | `queen-vs-pawn`, `rook-vs-pawn` | find-move, yes-no | kỹ thuật | 35 | queenEndgame, rookEndgame |
| Tàn cuộc xe: vua chặn trước tốt, cắt vua, xây cầu, khoảng cách chiếu | `rook-ending` | find-move, defend | 2-4 nước | 40 | rookEndgame |
| Đường hòa: pát, không đủ quân, tượng sai màu | `draw-resource-2` | save-draw | 2-5 nước | 35 | sinh mới |

## Bậc D. Khá (1800 trở lên)

Mục tiêu: tự quét dấu hiệu trên bàn rồi mới tính; kế hoạch ngắn khi không có
đòn; chuyển về tàn cuộc đã biết kết quả. Khoảng 30% số bài là `mix`.

| Chủ đề | Tag | Loại bài | Độ sâu | Số bài | Lichess theme |
|---|---|---|---|---|---|
| Trừng phạt vua kẹt giữa bàn | `king-in-center` | find-move | 3-5 nước | 30 | exposedKing |
| Chọn nước phát triển đúng | `developing-move` | choice | 1 nước | 20 | sinh mới |
| Hậu ăn tốt xa rồi bị bắt | `poisoned-pawn` | find-move | 2-4 nước | 15 | trappedPiece |
| Tấn công vua: điểm yếu, đường vào, loại bảo vệ, tượng khác màu | `king-attack-2` | find-move | 3-6 nước | 70 | kingsideAttack |
| Kế hoạch ngắn | `mini-plan` | plan | 1-2 nước | 50 | quietMove |
| Tượng tốt, tượng xấu; mã chống tượng | `minor-pieces` | plan, find-move | tùy bài | 60 | bishopEndgame, knightEndgame |
| Đổi quân về tàn cuộc thắng | `liquidation` | yes-no, find-move | 2-4 nước | 20 | sinh mới |
| Zugzwang | `zugzwang` | find-move | 2-4 nước | 20 | zugzwang |
| Pháo đài, chiếu vĩnh viễn | `fortress` | yes-no, save-draw | tùy bài | 30 | sinh mới |
| Tàn cuộc xe thực chiến: xe hoạt động, xe sau tốt thông | `rook-ending-2` | find-move, defend | 3-5 nước | 70 | rookEndgame |
| Tàn cuộc tượng cùng màu, khác màu | `bishop-endings` | find-move, defend | 3-5 nước | 50 | bishopEndgame |
| Tổng hợp không ghi chủ đề | (mọi tag) | mix | 3-6 nước | 300 | theo rating |

## Việc còn mở

- Số bài ở trên là mục tiêu đề xuất của dự án, chưa kiểm tra kho Lichess có đủ
  bài khớp hay không.
- Các dòng ghi "sinh mới" cần công cụ sinh thế cờ và kiểm tra bằng engine.
- Sách Steps hầu như không có bài khai cuộc; phần khai cuộc cần nguồn khác
  (xem `explanation-principles.md`).
