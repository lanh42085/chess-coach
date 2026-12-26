# Explanation principles — nguyên tắc dùng để giải thích nước đi

File này là danh mục các **bài học** mà màn hình review có thể nói với người
chơi. Mỗi bài học gồm: dấu hiệu mà code kiểm tra được trên bàn cờ, nguyên tắc
rút ra (viết bằng lời của dự án), câu tự hỏi cho ván sau, và bậc trình độ bắt
đầu nên nói tới nó.

Quy ước:

- **Dấu hiệu** do code và engine xác định. LLM (ở mốc sau) chỉ diễn đạt lại,
  không tự tìm dấu hiệu.
- **Bậc** A, B, C, D như trong `exercise-specs.md`. Người chơi bậc thấp không
  nghe thuật ngữ của bậc cao hơn: dưới 1400 không nói "Lucena", "Philidor",
  "tam giác"; chỉ nói "đưa vua ra", "vua đứng trước tốt", "coi chừng pát".
- **Tag** trùng với tag bài tập, để một lỗi trong ván dẫn thẳng tới bài luyện.
- **Gốc** là nơi ý tưởng được đối chiếu: S1..S6 = sách bài tập Steps,
  F = Fischer, Si1..Si8 = các phần của Silman, C = kiến thức phổ thông
  (chưa có sách nào trong thư mục xác nhận).

Mỗi lời giải thích trên màn hình có 4 phần:

1. Chuyện gì xảy ra (sự thật trên bàn).
2. Nguyên tắc (một câu dùng lại được ở ván khác).
3. Nước tốt hơn và nó đạt được gì (theo dòng nước của engine).
4. Câu tự hỏi lần sau.

Nước tốt chỉ nhận một câu khen kèm tên nguyên tắc đã làm đúng.

## Thói quen chung (mọi giai đoạn)

Đây là xương sống. Một lỗi thuộc nhóm này luôn được nói trước lỗi theo giai đoạn.

| Tag | Dấu hiệu code kiểm tra | Nguyên tắc | Câu tự hỏi | Bậc | Gốc |
|---|---|---|---|---|---|
| `hanging-piece` | sau nước đi, một quân của mình bị tấn công mà không được bảo vệ, hoặc bị quân rẻ hơn tấn công; engine ăn nó | Trước khi đi, nhìn lại từng quân của mình có ai đang giữ nó không | "Nước này bỏ quân nào lại một mình?" | A | S1 |
| `missed-capture` | đối thủ có quân không được bảo vệ, engine ăn, mình không ăn | Quân không ai giữ là mục tiêu đầu tiên cần tìm | "Đối thủ có quân nào không ai giữ?" | A | S1 |
| `count-attackers` | ô trao đổi: số quân tấn công ít hơn hoặc bằng số quân bảo vệ mà vẫn ăn, và thiệt quân | Đếm quân tấn công và quân bảo vệ trước khi ăn | "Bên nào có nhiều quân nhắm vào ô này hơn?" | A | S1, F |
| `bad-trade` | đổi quân thiệt điểm | Tính bằng giá trị quân, ăn được chưa chắc là lợi | "Tôi mất gì để lấy được gì?" | A | S1 |
| `missed-threat` | nước trước của đối thủ tạo đe dọa (engine: bỏ qua thì thiệt lớn), mình không đáp | Trước khi nghĩ nước của mình, hỏi đối thủ vừa đe dọa gì | "Nước vừa rồi của họ muốn làm gì?" | B | S3, S5 |
| `answer-threat` | đáp đe dọa bằng cách kém nhất trong 4 cách (chạy, bảo vệ, ăn quân tấn công, chắn) | Có bốn cách đáp một đe dọa; xét cả bốn | "Tôi đã xét đủ bốn cách chưa?" | A | S1 |
| `temptation` | nước đi tạo đòn trông thắng nhưng có nước bác bỏ | Đừng tin nước đầu tiên trông hay; thử nước đáp mạnh nhất của đối thủ | "Họ đáp mạnh nhất là gì?" | B | S3 |
| `missed-mate` | có chiếu hết trong 1-3 nước mà không đi | Xét mọi nước chiếu trước | "Tôi có nước chiếu nào không?" | A | F, S1 |
| `allowed-mate` | nước đi cho đối thủ chiếu hết 1-3 nước | Kiểm tra vua mình trước khi ăn quân | "Sau nước này vua tôi còn an toàn không?" | A | F |

## Khai cuộc

Lưu ý nguồn: bộ Steps hầu như không dạy khai cuộc (ba quy tắc ở Step 2, một
trang về thời gian ở Step 5, vài trang ở Step 6); Fischer và Silman không có.
Vì vậy phần lớn dòng dưới đây có gốc C.

Đã đối chiếu ngày 25/12/2026 với *Chess Fundamentals* (Capablanca, bản Project
Gutenberg 33870, miền công), ký hiệu gốc "Ca" kèm số mục. Phạm vi đã đọc: mục
6-7, 20-25 và các ván 2-4, 6 của phần II; mục 27-33 và ván 8-14 chưa đọc.
Kết quả: ra quân nhanh, không đi một quân hai lần, trung tâm và tụt phát
triển đều có trong sách; hậu ra sớm chỉ có gián tiếp qua một ví dụ; nhập
thành được coi là một phần của việc ra quân, sách không có quy tắc riêng về
giữ quyền nhập thành (dòng `lost-castling` vẫn là gốc C).

Sáu dòng đầu bảng (từ `opening-center` tới `lost-castling`) đã có trong code
từ M5b; năm dòng còn lại chưa làm.

Phạm vi giai đoạn: từ nước 1 đến khi cả hai bên đã ra gần hết quân nhẹ và
nhập thành, hoặc khi lượng quân trên bàn giảm tới ngưỡng trung cuộc.

| Tag | Dấu hiệu code kiểm tra | Nguyên tắc | Câu tự hỏi | Bậc | Gốc |
|---|---|---|---|---|---|
| `opening-center` | hết nước 6 mà chưa có tốt nào ở 4 ô giữa và không quân nào nhắm vào đó | Mở đầu bằng việc chiếm hoặc kiểm soát trung tâm | "Nước này có giúp tôi ở trung tâm không?" | A | S2, Ca §7 |
| `opening-development` | số quân nhẹ đã rời hàng cuối ít hơn đối thủ từ 2 trở lên | Mỗi nước khai cuộc nên đưa thêm một quân mới ra trận | "Quân nào của tôi còn chưa ra?" | A | S2, S5, Ca §6, §22 |
| `same-piece-twice` | một quân đi lần thứ hai trước nước 10 khi còn 2 quân nhẹ chưa ra, và không phải để ăn quân hay tránh mất quân | Đừng đi một quân hai lần khi quân khác còn ngồi nhà | "Có quân nào chưa ra mà tôi nên đi trước không?" | A | Ca §6, §22 |
| `early-queen` | hậu ra trước nước 6 rồi bị đuổi mất nhịp (đối thủ ra quân kèm tấn công hậu) | Hậu ra sớm thành mục tiêu, đối thủ ra quân miễn phí | "Hậu ra đây có bị đuổi không?" | A | C, Ca §7 (gián tiếp) |
| `late-castling` | sau nước 12 vua còn ở giữa, vẫn nhập thành được, và cột giữa đang mở hoặc nửa mở | Đưa vua vào chỗ an toàn trước khi trung tâm mở | "Vua tôi đã an toàn chưa?" | A | S2, S6, Ca §6 (một phần) |
| `lost-castling` | vua hoặc xe đi làm mất quyền nhập thành khi không bị ép | Giữ quyền nhập thành cho tới khi dùng nó | "Nước này có làm tôi hết nhập thành không?" | B | C |
| `king-shield-pawn` | đẩy tốt trước vua đã nhập thành mà engine đánh giá tụt | Tốt trước vua là lá chắn, đẩy rồi không lùi lại được | "Đẩy tốt này có mở đường tới vua tôi không?" | B | S6 |
| `pawn-grab` | hậu ăn tốt ở cánh (b2, b7...) trong khai cuộc rồi bị bắt hoặc bị tấn công mất nhịp | Đừng đem hậu đi ăn một tốt xa khi chưa ra hết quân | "Ăn tốt này tôi mất mấy nhịp?" | C | S6 |
| `unused-lead` | hơn 2 quân phát triển trở lên nhưng đi nước chậm, engine thích mở thế cờ | Hơn thời gian thì phải mở thế cờ và tấn công ngay, kẻo đối thủ đuổi kịp | "Tôi đang hơn quân ra trận; mở đường nào được?" | C | S5 |
| `king-in-center` | vua đối thủ kẹt giữa, engine mở cột giữa, mình không làm | Vua địch còn ở giữa thì mở cột trung tâm | "Vua họ chưa nhập thành; tôi mở được cột nào?" | C | S6 |
| `opening-name` | tên khai cuộc và nước đầu tiên rời lý thuyết (tra bảng khai cuộc mở) | Biết mình đang chơi khai cuộc gì và ý tưởng chính của nó | (chỉ thông tin, không chấm lỗi) | A | dữ liệu mở |

## Trung cuộc

### Chiến thuật

Năm dòng `fork`, `pin`, `skewer`, `discovered-attack`, `trapped-piece` đã có
trong code từ M5c-1 (src/lib/explain/tactics.ts). Code chỉ nhận hình trên bàn
cờ; lỗi "dính đòn" hay "bỏ lỡ đòn" chỉ được nêu khi dòng của engine dùng đúng
đòn đó và có chênh lệch quân. Chưa nhận ra: đòn cần nước chuẩn bị, ghim lên
tốt, và đánh đôi mà mục tiêu chỉ là tốt.

Từ M5c-2 (src/lib/explain/defenders.ts) có thêm `remove-defender`,
`pinned-defender`, `attack-pinned`, `overloaded`, `intermezzo`, và hai dòng
`answer-threat`, `temptation` của bảng thói quen chung. Giới hạn:
`remove-defender` chỉ nhận trường hợp ĂN quân bảo vệ (chưa nhận đuổi hoặc
dụ); `overloaded` chỉ nhận khi quân bảo vệ bị kéo đi bằng một nước ăn lại;
`pinned-defender` chỉ tính ghim vào vua; `temptation` chỉ nói nước đáp của
engine là gì, chưa giải thích vì sao nó mạnh. Còn lại chưa làm:
`interference`, `prep-move`.

| Tag | Dấu hiệu code kiểm tra | Nguyên tắc | Câu tự hỏi | Bậc | Gốc |
|---|---|---|---|---|---|
| `fork` | một nước tấn công hai mục tiêu (vua, quân, ô chiếu hết) mà đối thủ không cứu được cả hai; bỏ lỡ hoặc dính phải | Hai mục tiêu cùng lúc thì chỉ cứu được một | "Có nước nào đánh hai chỗ một lúc không?" | A | S2 |
| `pin` | quân bị ghim vào vua hoặc quân giá trị hơn; bỏ lỡ hoặc dính phải | Hai quân của mình trên một đường thẳng là mời đối thủ ghim | "Quân nào của tôi đang đứng thẳng hàng?" | A | S2 |
| `attack-pinned` | có quân bị ghim, engine tăng quân tấn công nó (thường bằng tốt) | Quân bị ghim không chạy được: dồn thêm quân vào nó | "Tôi thêm được ai vào quân bị ghim?" | B | S3 |
| `pinned-defender` | quân "bảo vệ" thật ra đang bị ghim; đòn dựa trên điều đó | Quân bị ghim không bảo vệ được gì | "Quân đang giữ ô này có thật sự đi được không?" | B | S3, S4 |
| `skewer` | chiếu hoặc tấn công xuyên qua một quân tới quân phía sau | Quân giá trị đứng trước quân khác trên một đường là mục tiêu xiên | "Sau quân này trên đường thẳng là gì?" | B | S3 |
| `discovered-attack` | có cặp quân trên một đường; quân trước rời đi kèm đe dọa | Hai quân trên một đường là khẩu pháo; hỏi quân trước làm được gì | "Tôi có khẩu pháo nào chưa bắn?" | A | S2, S5 |
| `remove-defender` | một quân địch là người duy nhất giữ mục tiêu; ăn, đuổi hoặc dụ nó đi thì thắng | Mỗi quân bảo vệ có một việc; tìm quân đó và làm nó bỏ việc | "Ai đang giữ ô đó, và tôi làm nó rời đi được không?" | A | S2, S3, F |
| `overloaded` | một quân địch phải giữ hai thứ cùng lúc | Một quân không làm được hai việc | "Quân này đang gánh mấy việc?" | C | S4 |
| `interference` | đặt quân vào giữa quân bảo vệ và thứ nó giữ | Cắt đường của quân bảo vệ cũng như loại nó | "Tôi chặn được đường bảo vệ nào?" | C | S4 |
| `trapped-piece` | một quân còn rất ít ô chạy an toàn và bị tấn công | Quân ít đường lui là mục tiêu; quân mình đi sâu phải có đường về | "Quân này còn ô nào để chạy?" | B | S3, S6 |
| `prep-move` | đòn chưa có sẵn nhưng dòng engine bắt đầu bằng dụ, đuổi, nhắm hoặc dọn đường rồi mới ra đòn | Đòn chưa được thì hỏi: một nước nào làm cho nó được? | "Thiếu gì để đòn này thành? Tôi tạo ra nó được không?" | C | S4, S5 |
| `intermezzo` | thay vì ăn lại ngay, có nước chen giữa mạnh hơn | Không bắt buộc phải ăn lại ngay | "Có nước chen nào mạnh hơn ăn lại không?" | C | S5 |

### Tấn công và bảo vệ vua

Từ M5c-3 (src/lib/explain/kingSafety.ts) có trong code: `back-rank`, `luft`,
`left-back-rank`, `lure-defender`, `pawn-cover-sac`, cùng hai dòng khai cuộc
`king-shield-pawn` và `king-in-center`. Năm dòng đầu chỉ là đặt tên cho thế
chiếu hết mà engine đã tìm ra (trong 3 nước): code đi theo dòng của engine
tới nước chiếu hết rồi xem hình. Giới hạn: `back-rank` chưa đếm quân tấn công
và bảo vệ ô vào; `king-shield-pawn` chỉ dựa trên việc engine chấm nước đẩy
tốt là yếu, chưa chỉ ra đường tấn công nào mở ra; `king-in-center` chỉ nhận
nước ăn bằng tốt mở cột d hoặc e. Chưa làm: `king-attack-order`,
`mate-patterns`.

| Tag | Dấu hiệu code kiểm tra | Nguyên tắc | Câu tự hỏi | Bậc | Gốc |
|---|---|---|---|---|---|
| `back-rank` | vua ở hàng cuối, các ô phía trước bị tốt mình chặn, xe hoặc hậu địch vào được hàng đó; đếm quân tấn công và bảo vệ ô vào | Vua không có lỗ thoát thì hàng cuối là điểm chết | "Vua tôi có ô thoát chưa? Quân nào đang giữ hàng cuối?" | B | F |
| `luft` | một nước tốt trước vua biến đe dọa chiếu hết thành không còn | Tạo ô thoát cho vua đúng lúc đáng một nước | "Có nên mở lỗ thoát cho vua bây giờ không?" | B | F |
| `left-back-rank` | xe hoặc hậu rời hàng cuối để ăn quân rồi bị chiếu hết | Kiểm tra vua mình trước khi rút quân giữ nhà đi ăn | "Quân này đang giữ gì ở nhà?" | B | F |
| `lure-defender` | quân duy nhất giữ ô chiếu hết bị dụ đi bằng thí quân | Tìm quân giữ ô chiếu hết rồi kéo nó đi | "Chỉ một quân giữ ô đó thôi sao?" | B | F, S5 |
| `pawn-cover-sac` | thí hậu hoặc xe vào tốt cạnh vua, ô đó có tượng hoặc mã yểm trợ, có quân nặng thứ hai theo sau | Xét cả nước chiếu bằng thí quân vào lá chắn tốt | "Tôi đã xét hết các nước chiếu, kể cả thí quân chưa?" | C | F |
| `king-attack-order` | tấn công vua khi số quân tham gia ít hơn số quân bảo vệ; engine thích thêm quân trước | Tấn công vua theo thứ tự: thêm quân, mở đường, loại quân bảo vệ, rồi mới kết thúc | "Tôi có đủ quân ở đây chưa?" | C | S4, S6 |
| `mate-patterns` | bỏ lỡ hình chiếu hết quen thuộc của một cặp quân | Thuộc hình chiếu hết thì nhìn ra thí quân | "Cặp quân này chiếu hết theo hình nào?" | C | S3, S4 |

### Chiến lược

Từ M5c-4 (src/lib/explain/strategy.ts) có trong code: `pawn-structure`,
`trade-when-ahead`, `open-file`, `seventh-rank`, `outpost`, và dòng khai cuộc
`pawn-grab`. Các dòng này chỉ được nêu khi nước đi yếu mà không có lý do cụ
thể nào hơn và dòng của engine không mất quân. Giới hạn: `pawn-structure`
chỉ xét tốt chồng và tốt cô lập do chính nước tốt của mình tạo ra;
`open-file` chỉ tính cột không còn tốt nào; `outpost` chỉ tính mã ở hàng 5-6
có tốt mình giữ. Chưa làm vì chưa có dấu hiệu đủ chắc để code nhận ra:
`bad-bishop`, `worst-piece`, `unused-lead` (khai cuộc); `liquidation` chờ
bảng tra tàn cuộc ở M5d.

| Tag | Dấu hiệu code kiểm tra | Nguyên tắc | Câu tự hỏi | Bậc | Gốc |
|---|---|---|---|---|---|
| `pawn-structure` | nước đi tạo tốt chồng, tốt cô lập cho mình không vì lý do gì; hoặc bỏ lỡ cơ hội làm thế với đối thủ | Nước tốt là vĩnh viễn; cấu trúc hỏng thì không sửa lại được | "Nước tốt này để lại điểm yếu nào?" | B | S3, S4 |
| `seventh-rank` | xe lên được hàng 7 (nhốt vua hoặc đánh tốt) mà không lên | Xe lên hàng 7 là mục đích của cột mở | "Xe tôi vào được hàng 7 không?" | C | S4, S5 |
| `open-file` | có cột mở, xe đối thủ chiếm trước hoặc mình không đưa xe ra | Chiếm cột mở trước; chỉ mở cột khi mình giữ được nó | "Cột nào đang mở, xe ai ở đó?" | C | S5 |
| `outpost` | có ô sâu trong trận địa địch mà tốt địch không đuổi được, mã mình tới được | Ô mạnh là nhà cho mã | "Có ô nào tốt họ không đuổi được?" | C | S5 |
| `trade-when-ahead` | đang hơn quân rõ mà tránh đổi quân, hoặc đang kém mà chủ động đổi | Hơn quân thì đổi quân (giữ tốt); kém quân thì đổi tốt (giữ quân) | "Tôi đang hơn hay kém? Đổi quân này lợi cho ai?" | B | S1, Si7 |
| `bad-bishop` | tượng bị chính tốt mình chặn trên cùng màu ô; engine thích đổi nó | Đặt tốt khác màu với tượng của mình | "Tốt của tôi có đang che tượng mình không?" | D | S6 |
| `worst-piece` | không có đòn; dòng engine là cải thiện một quân đang ít ô đi nhất | Không có đòn thì cải thiện quân đứng tệ nhất | "Quân nào của tôi đang làm ít việc nhất?" | D | S6 |
| `liquidation` | đổi quân dẫn vào tàn cuộc mà bảng tra hoặc engine cho kết quả đổi hẳn | Trước khi đổi về tàn cuộc, phải biết tàn cuộc đó thắng hay hòa | "Sau khi đổi hết, thế còn lại ai thắng?" | D | S6, Si4 |

## Tàn cuộc

Từ M5d-1 có trong code (src/lib/explain/endgame.ts, src/lib/tablebase.ts):
`stalemate-aware`, `insufficient-material`, `liquidation`, `draw-resource`,
`basic-mates`. Thế cờ còn từ 7 quân trở xuống được hỏi bảng tra Syzygy của
Lichess qua route /api/tablebase; khi nước đi làm kết quả chắc chắn xấu đi
mà không khớp tag nào thì lời giải thích vẫn nêu kết quả trước và sau. Giới
hạn: `liquidation` chỉ nhận ra khi thế cờ TRƯỚC nước đổi quân đã còn từ 7
quân trở xuống; `draw-resource` chỉ nêu nước giữ hòa, chưa nói đó là chiếu
vĩnh viễn, pát hay pháo đài; `basic-mates` chỉ tính hậu hoặc xe chống vua
trơ trọi và chỉ nhắc khi chậm hơn từ 2 nước. Khi bảng tra nói kết quả không
đổi thì nhãn "inaccuracy" của engine không được coi là lỗi.

Từ M5d-2 có trong code (src/lib/explain/pawnEndings.ts): `king-before-pawn`,
`key-squares`, `opposition`, `pawn-square`, `rook-pawn-draw`, `passed-pawn`,
`passive-king`. Năm tag đầu chỉ xét khi trên bàn chỉ còn vua và tốt; hai tag
sau xét ở mọi tàn cuộc. Quy tắc chỉ được nêu tên khi nước của engine làm
đúng quy tắc đó còn nước đã đi thì không. Giới hạn: `opposition` chỉ nhận
thế đối mặt gần (cách một ô trên cùng cột hoặc hàng), chưa có đối mặt xa và
đối mặt chéo; `key-squares` và `king-before-pawn` chỉ tính cho một tốt chống
vua trơ trọi; `pawn-square` chỉ đếm vua và tốt, không tính quân cản đường;
`rook-pawn-draw` chỉ nêu khi bảng tra xác nhận kết quả đổi. Nước không phải
lỗi được khen bằng ba câu: đưa vua ra giữa, đẩy hoặc tạo tốt thông, chiếm
thế đối mặt. Ngưỡng tàn cuộc: còn từ 6 quân (không tính vua, tốt) trở xuống,
hoặc đã hết hậu và còn từ 8 quân trở xuống. Trong tàn cuộc không còn chê
đẩy tốt trước mặt vua (`king-shield-pawn`).

Từ M5d-3 có trong code (src/lib/explain/pieceEndings.ts): `wrong-bishop`,
`opposite-bishops`, `rook-behind-passer`, `cut-off-king`, `active-rook`. Ba
tag xe chỉ xét khi trên bàn chỉ còn vua, xe và tốt, và nước của engine là
nước xe. Giới hạn: `wrong-bishop` chỉ nêu khi bảng tra xác nhận thắng thành
hòa; `opposite-bishops` với thế trên 7 quân dựa vào nhãn lỗi của engine nên
chỉ nói "khó thắng nhất", không nói chắc là hòa; `cut-off-king` chỉ xét cắt
theo cột sát cột vua địch, chưa xét cắt theo hàng; `active-rook` chỉ nêu khi
xe lùi về giữ một tốt đang bị tấn công, mất từ nửa số ô đi được, còn nước xe
của engine bỏ mặc tốt đó. Nước không phải lỗi được khen bằng hai câu: đặt xe
sau tốt thông, cắt vua địch theo cột. Chưa làm trong M5d: `zugzwang`,
`breakthrough`, `pawn-race`, `outside-passer`, `rook-ending-defence`,
`rook-ending-win`, `queen-vs-pawn`, `majority-frozen`,
`defender-trades-pawns`, `two-weaknesses`.

Phạm vi giai đoạn: khi lượng quân nặng nhẹ còn ít (ngưỡng cụ thể chốt ở phần
code). Khi còn từ 7 quân trở xuống, kết quả thắng hay hòa lấy từ bảng tra
Syzygy nên lời giải thích nói được chính xác "trước nước này là hòa, sau nước
này là thua".

| Tag | Dấu hiệu code kiểm tra | Nguyên tắc | Câu tự hỏi | Bậc | Gốc |
|---|---|---|---|---|---|
| `basic-mates` | hậu hoặc xe với vua chống vua trơ trọi mà mất quá nhiều nước, chiếu vô ích, vùng của vua địch không thu hẹp | Chiếu hết xảy ra ở mép bàn: thu hẹp cái hộp, đưa vua mình tới giúp | "Vùng của vua họ có nhỏ lại sau nước này không?" | A | Si1 |
| `stalemate-aware` | đang thắng lớn, nước đi làm vua địch hết nước mà không bị chiếu | Khi vua địch gần hết ô, kiểm tra nó còn nước đi không | "Sau nước này họ còn nước nào hợp lệ không?" | A | Si1, S1 |
| `insufficient-material` | bên thắng để mất tốt cuối cùng, còn lại một quân nhẹ hoặc hai mã; hoặc bên thủ bỏ lỡ nước thí quân lấy tốt cuối | Biết bộ quân nào chiếu hết được; bên thủ đổi về bộ không chiếu hết được | "Nếu tốt cuối mất thì còn thắng được không?" | A | Si2, S5 |
| `passive-king` | hậu đã đổi, quân ít, vua vẫn ở hàng cuối nhiều nước trong khi engine đưa vua ra | Tàn cuộc thì vua là quân chiến đấu, phải ra giữa bàn | "Vua tôi có đang đứng xem không?" | A | Si2, S4 |
| `pawn-square` | vua bước ra ngoài ô vuông của tốt khi còn ở trong được; hoặc không đẩy tốt khi vua địch ở ngoài | Không cần đếm từng nước: xem vua có nằm trong ô vuông của tốt không | "Vua họ có đuổi kịp tốt này không?" | B | S3, Si4 |
| `opposition` | tàn cuộc tốt: nước vua trao quyền đối mặt cho đối thủ khi có nước giữ được | Hai vua đối mặt, ai không phải đi là người lợi | "Sau nước này ai phải nhường đường?" | B | Si2, Si3 |
| `king-before-pawn` | đẩy tốt khi vua mình còn đứng ngang hoặc sau nó, và bảng tra đổi kết quả | Vua đi trước, tốt theo sau | "Vua tôi đã đứng trước tốt chưa?" | B | Si3, S3 |
| `key-squares` | vua không tới ô then chốt của tốt khi tới được | Vua tới được ô then chốt thì tốt phong cấp | "Vua tôi cần tới ô nào?" | B | S3, S5 |
| `rook-pawn-draw` | bên mạnh đổi về chỉ còn tốt cột a hoặc h khi giữ được tốt khác; bên thủ không chạy về góc | Tốt cột biên dễ hòa nhất; bên thủ chạy về góc phong cấp | "Còn lại tốt biên thì có thắng được không?" | B | Si2, Si4 |
| `outside-passer` | có tốt thông xa nhưng vua cứ đứng giữ nó thay vì đi ăn tốt cánh kia | Tốt thông xa là mồi: để vua họ đi ăn nó, vua mình ăn cánh còn lại | "Tốt này để thắng hay để dụ?" | B | Si3, S4 |
| `passed-pawn` | có tốt thông đẩy được an toàn mà không đẩy; hoặc không chặn tốt thông địch | Tốt thông phải được đẩy, tốt thông địch phải bị chặn | "Tốt thông nào trên bàn đang nguy hiểm nhất?" | C | S4 |
| `majority-frozen` | nước tốt làm đa số tốt của mình không còn tạo được tốt thông | Đừng để một tốt địch khóa hai tốt mình | "Sau nước này cánh tốt của tôi còn tạo được tốt thông không?" | B | Si3 |
| `pawn-race` | cả hai chạy tốt; bỏ lỡ phong cấp kèm chiếu, hoặc tính sai nhịp | Chạy đua tốt thì đếm nhịp, và xem chuyện gì xảy ra sau khi cả hai phong hậu | "Ai phong trước, và phong xong có chiếu không?" | C | S5, Si6 |
| `breakthrough` | nhóm tốt đối mặt; nước tốt nhất của engine là thí tốt | Thí một hai tốt để một tốt chạy thoát | "Có thí tốt nào mở đường cho tốt khác không?" | C | S5, Si5 |
| `zugzwang` | thế mà bên phải đi thì thua; dòng engine là nước vua "phí nhịp" | Có lúc mất một nhịp là thắng: chuyển lượt đi cho đối thủ | "Nếu tới lượt họ đi thì sao?" | C | Si5, S6 |
| `active-rook` | xe đứng bị động trước hoặc cạnh tốt mình trong khi engine cho xe hoạt động, kể cả bỏ tốt | Tàn cuộc xe: xe hoạt động quý hơn một tốt | "Xe tôi đang tấn công hay chỉ đứng gác?" | C | Si4, S5, S6 |
| `rook-behind-passer` | xe đứng trước tốt thông của mình thay vì sau; bên thủ không đặt xe sau tốt thông địch | Xe đứng sau tốt thông, của mình hay của họ đều vậy | "Xe tôi ở trước hay sau tốt thông?" | C | Si6, S6 |
| `cut-off-king` | không dùng xe cắt vua địch khỏi tốt; hoặc để vua mình bị cắt | Dùng xe dựng hàng rào chặn vua địch | "Xe tôi chặn được vua họ ở cột nào?" | C | Si4, S5 |
| `rook-ending-defence` | xe và tốt chống xe: bên thủ để xe bị động ở hàng cuối hoặc vua rời ô phong cấp; bảng tra đổi từ hòa sang thua | Bên thủ: vua đứng trước tốt, xe giữ hàng phía trước tốt, tốt tiến thì ra sau chiếu | "Vua tôi còn trước tốt không? Xe tôi còn chiếu được từ xa không?" | C | Si4 |
| `rook-ending-win` | xe và tốt chống xe ở thế thắng theo bảng tra mà hòa | Bên thắng: tốt lên hàng 7, vua phía trước, rồi che vua khỏi chiếu | "Tôi che vua khỏi các nước chiếu bằng cách nào?" | C | Si4, S5 |
| `wrong-bishop` | bên mạnh giữ tốt biên có ô phong khác màu tượng; bên thủ không chạy về góc đó | Tượng và tốt biên chỉ thắng khi tượng kiểm soát ô phong cấp | "Tượng tôi có giữ được ô phong không?" | C | Si4, S5 |
| `opposite-bishops` | bên hơn tốt đổi về tượng khác màu; hoặc bên kém không chịu đổi | Tượng khác màu là vũ khí hòa trong tàn cuộc | "Đổi xong còn tượng khác màu thì có thắng nổi không?" | C | Si4, S6 |
| `queen-vs-pawn` | hậu chống tốt hàng 7: chiếu loanh quanh, vua không tới gần | Ép vua họ đứng trước tốt của họ để vua mình tiến thêm một bước | "Nước chiếu này có cho vua tôi tới gần không?" | C | Si4, S4 |
| `draw-resource` | đang thua, có chiếu vĩnh viễn, pát hoặc pháo đài theo engine hay bảng tra mà không dùng | Thế xấu vẫn còn đường hòa: chiếu vĩnh viễn, pát, pháo đài | "Tôi có đường hòa nào không?" | B | S3, S5, S6 |
| `defender-trades-pawns` | bên thủ tránh đổi tốt, hoặc bên thắng đổi hết tốt | Bên kém đổi tốt, bên hơn giữ tốt | "Đổi tốt này lợi cho ai?" | C | Si7 |
| `two-weaknesses` | đối thủ bị động hoàn toàn; engine mở mặt trận thứ hai, mình cố phá một chỗ | Một điểm yếu thì giữ được; tạo thêm điểm yếu thứ hai ở cánh kia | "Họ đang giữ được chỗ này; tôi mở thêm chỗ nào?" | D | Si8 |

## Diễn đạt bằng LLM (M5e-1)

- Model: Claude Sonnet 5.6. So sánh trên 30 nước (scripts/wording) cho thấy
  Haiku 5.5 hay thêm chi tiết cờ không có trong ghi chú; Sonnet thì không.
- LLM chỉ nhận đúng các câu mà phần review đã hiện (điều đã xảy ra, bài học,
  nước tốt hơn, dòng engine) và viết lại thành 1 đến 4 câu. Nó không thấy bàn
  cờ và không được thêm nhận định cờ nào.
- Chỉ gọi cho nước có lỗi. Nước ổn giữ câu mẫu.
- Nước yếu mà quy tắc không tìm ra bài học ("no simple reason"): nút "Explain
  why". Trình duyệt gửi thế cờ (FEN), nước đã đi, hai dòng engine và điểm
  engine; máy chủ tự dựng lại danh sách quân và các dòng bằng luật cờ rồi
  hỏi Claude Opus 5.6 vì sao nước đó kém hơn. Engine là trọng tài: model
  không được cãi phán quyết hay đề xuất nước khác, lý do phải chỉ vào một
  nước trong dòng engine. Thử trên 17 nước thật (scripts/wording/reason.mjs):
  Opus sai 1 câu, Sonnet sai 2. Giao diện ghi "It can be wrong." Cách thử
  trước đó, chỉ cho model kể lại dòng engine, đúng dữ kiện nhưng không nêu
  được lý do nên đã bỏ.
- Chỉ người đã đăng nhập, chỉ khi bấm nút, tối đa 40 lần mỗi ngày mỗi tài
  khoản. Câu đã viết được nhớ trong trình duyệt để không trả tiền hai lần.
- Lưới an toàn: câu trả lời có nước đi hoặc ô cờ không nằm trong ghi chú, hay
  dài quá 90 từ, thì bị bỏ và giữ câu mẫu. Lưới này không bắt được nhận định
  viết bằng lời, nên độ tin cậy chủ yếu đến từ model và prompt.
- Người dùng luôn xem lại được ghi chú gốc bằng "Show the original notes".

## Tổng kết cuối ván (M5e-2)

Hiện dưới biểu đồ khi engine chấm xong, cho từng bên (nút White / Black).
Tính hoàn toàn bằng quy tắc, không gọi LLM, nên khách cũng xem được.

- Số nước yếu theo giai đoạn (khai cuộc, trung cuộc, tàn cuộc).
- 3 nước làm tụt xác suất thắng nhiều nhất; bấm vào thì bàn cờ nhảy tới đó.
- Bài học: gom nước yếu theo tag, tag gặp nhiều lần xếp trước, bằng nhau thì
  tag tốn nhiều hơn xếp trước; hiện tối đa 3, mỗi bài học là câu nguyên tắc
  của tag đó kèm các nước liên quan.
- Nước yếu không có tag chỉ đếm số lượng ("no simple lesson").
- "For your next game": câu hỏi tự kiểm của bài học đứng đầu.
- Dữ liệu (src/lib/explain/summary.ts) có sẵn tag, giai đoạn, mức tụt của
  từng nước yếu, để mốc bài tập sau này lưu thành điểm yếu. Chưa lưu vào DB.

## Việc còn mở

- Mọi dòng có gốc C cần được đối chiếu với một nguồn trước khi coi là chốt.
- Ngưỡng số trong cột dấu hiệu (nước 6, nước 10, nước 12, hơn 2 quân phát
  triển) là đề xuất ban đầu, sẽ chỉnh khi thử trên ván thật.
- Một số dấu hiệu khó nhận bằng code (kế hoạch ngắn, pháo đài, hai điểm yếu):
  để ở bậc D và làm sau cùng.
