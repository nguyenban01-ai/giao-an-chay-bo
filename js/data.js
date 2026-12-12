/* ==========================================================================
   js/data.js — Kho tri thức 4 Trụ Cột (Tiếng Việt 100%, chuẩn UTF-8)
   ========================================================================== */

window.AppData = (function () {
  const DISTANCES = [
    { id: 'health', label: 'Chạy khỏe giảm cân', km: 5, defaultGoal: 'Duy trì đều đặn & giảm mỡ bền vững', isTrail: false, minWeeks: 6, recWeeks: 8 },
    { id: '5k', label: '5 km (Đường bằng)', km: 5, defaultGoal: 'Hoàn thành vui khỏe (30-40 phút)', isTrail: false, minWeeks: 6, recWeeks: 8 },
    { id: '10k', label: '10 km (Đường bằng)', km: 10, defaultGoal: 'Hoàn thành bền bỉ dưới 65 phút', isTrail: false, minWeeks: 8, recWeeks: 10 },
    { id: '21k', label: '21 km (Half Marathon)', km: 21, defaultGoal: 'Về đích vững vàng dưới 2 giờ 15 phút', isTrail: false, minWeeks: 10, recWeeks: 12 },
    { id: '42k', label: '42 km (Full Marathon)', km: 42, defaultGoal: 'Chinh phục 42km an toàn không chuột rút', isTrail: false, minWeeks: 12, recWeeks: 16 },
    { id: 'trail25', label: 'Trail 25 km (Đường mòn)', km: 25, defaultGoal: 'Chinh phục 25km địa hình khỏe khoắn', isTrail: true, minWeeks: 10, recWeeks: 12 },
    { id: 'ultra55', label: 'Ultra Trail 55 km', km: 55, defaultGoal: 'Dưới 11 giờ', isTrail: true, minWeeks: 12, recWeeks: 13 },
    { id: 'ultra70', label: 'Ultra Trail 70 km', km: 70, defaultGoal: 'Dưới 15 giờ', isTrail: true, minWeeks: 14, recWeeks: 16 },
    { id: 'ultra100', label: 'Ultra Trail 100 km', km: 100, defaultGoal: 'Hoàn thành an toàn dưới Cut-off', isTrail: true, minWeeks: 16, recWeeks: 20 }
  ];

  const LEVELS = [
    { id: 'beginner', label: 'Người mới hoàn toàn (0-5 km)', desc: 'Chạy xen đi bộ (Run-Walk), tăng thời lượng tối đa 10%/tuần, bài sức mạnh không tạ.' },
    { id: 'intermediate', label: 'Trung cấp (đã chạy 10-21 km)', desc: 'Phân kỳ 3 giai đoạn (Xây nền có Deload -> Tăng cường -> Giảm tải Taper).' },
    { id: 'advanced', label: 'Chuyên sâu (đã chạy 42 km / Ultra)', desc: 'Tối ưu sức bền leo dốc, đỉnh tải cao và chiến thuật nạp năng lượng đường dài.' }
  ];

  const TERRAINS = [
    { id: 'road', label: 'Đường bằng (Công viên / Phố)', desc: 'Dễ kiểm soát nhịp tim đều, thêm cầu vượt hoặc cầu thang khi tập biến tốc dốc.' },
    { id: 'treadmill', label: 'Máy chạy bộ (Trong nhà)', desc: 'Chủ động chỉnh độ dốc 6-10% cho bài Hill Sprints và Power Hike.' },
    { id: 'trail', label: 'Dốc cao / Cầu thang / Đường mòn', desc: 'Rèn cổ chân vững chắc, kỹ thuật Power Hike leo dốc và thả dốc an toàn.' }
  ];

  const PHILOSOPHIES = [
    { id: 'med', label: 'MED — Cơ thể 4 giờ (Khuyên dùng cho người bận rộn)', desc: 'Minimal Effective Dose: 4 buổi tinh gọn hiệu quả sinh học tối đa, tránh quá tải chấn thương.' },
    { id: 'high_volume', label: 'Khối lượng cao (High Volume)', desc: 'Tăng thêm các buổi chạy nền tảng nhẹ nhàng (Easy Run) để tích lũy số km hằng tuần.' }
  ];

  const INJURIES = [
    {
      id: 'knee',
      label: 'Đau đầu gối (ITB / Runner’s Knee)',
      warning: 'Bảo vệ khớp gối: Không phanh gót khi xuống dốc, rút ngắn bước và tăng guồng chân. Hạ bậc Step-Up xuống 25-30cm, kiểm soát đầu gối không đổ vào trong.',
      extraTip: 'Ưu tiên lăn cơ đùi trước & dải chậu chày (ITB) kỹ 4 phút sau chạy.'
    },
    {
      id: 'ankle',
      label: 'Đau / Lỏng cổ chân',
      warning: 'Bảo vệ cổ chân: Khởi động xoay cổ chân kỹ 2 phút trước khi chạy. Tập Kiễng gót 2 chân trước khi lên 1 chân, tránh tiếp đất mạnh trên nền bê tông.',
      extraTip: 'Đi giày ôm gót tốt, giảm tốc khi đi qua đoạn rễ cây hoặc đá lăn.'
    },
    {
      id: 'calf',
      label: 'Đau bắp chân / Gân Achilles',
      warning: 'Bảo vệ bắp chân & Achilles: Hạ gót cực chậm khi tập kiễng gót, tránh leo dốc quá gắt (>10%) trong 3 tuần đầu. Bắt buộc giãn cơ bắp chân 60 giây/bên.',
      extraTip: 'Ngâm chân nước ấm 40-42°C muối gừng 15 phút sau buổi dài để tăng tuần hoàn gân.'
    },
    {
      id: 'back',
      label: 'Đau lưng dưới',
      warning: 'Bảo vệ lưng dưới: Giữ cột sống trung tính khi tập Plank và ưu tiên bài Cầu mông (Glute Bridge) thay cho Vung tạ nếu thấy căng thắt lưng.',
      extraTip: 'Gồng nhẹ cơ bụng khi leo dốc, không gập gù lưng về phía trước.'
    }
  ];

  // Khởi động động 5 phút (4 động tác có đồng hồ đếm ngược)
  const WARMUP_STEPS = [
    {
      name: '1. Xoay khớp cổ chân, gối & mở khớp hông',
      seconds: 75,
      cue: 'Xoay tròn cổ chân 10 vòng mỗi chiều, xoay gối nhẹ và mở vòng hông (hip circles) rộng đều để bôi trơn dịch khớp.'
    },
    {
      name: '2. Nâng cao đùi bước chậm & đánh tay 90°',
      seconds: 75,
      cue: 'Bước đều tại chỗ, nâng gối ngang hông, đánh tay dọc thân. Giữ lưng thẳng, mắt nhìn thẳng phía trước.'
    },
    {
      name: '3. Đá lăng chân trước-sau & ngang (Leg Swings)',
      seconds: 75,
      cue: 'Vịn nhẹ tường/cây, đá lăng từng chân mềm mại trước-sau (15 lần) rồi đá ngang (15 lần) mỗi bên để kích hoạt cơ mông & gân kheo.'
    },
    {
      name: '4. Bước chùng tới xoay thân (World’s Greatest Stretch)',
      seconds: 75,
      cue: 'Bước dài 1 chân lên trước, hạ nhẹ hông, xoay vai mở ngực về phía chân trước. Đổi bên nhịp nhàng để mở cơ gập hông.'
    }
  ];

  // Giãn cơ tĩnh 10 phút (5 nhóm cơ, 60s/bên = 120s/nhóm -> tổng 10 phút)
  const COOLDOWN_STEPS = [
    {
      name: '1. Bắp chân & Gân Achilles (Chân trái -> Chân phải)',
      seconds: 120,
      cue: 'Đứng chống tay vào tường, bước 1 chân ra sau ép gót chạm đất 60 giây/bên (30s thẳng gối + 30s hơi khuỵu gối để giãn sâu cơ dép).'
    },
    {
      name: '2. Cơ đùi trước (Chân trái -> Chân phải)',
      seconds: 120,
      cue: 'Đứng vịn tường, gập gót chân ra sau chạm mông, khép 2 gối gần nhau và đẩy nhẹ hông ra trước. Giữ 60 giây/bên, hít thở sâu.'
    },
    {
      name: '3. Cơ đùi sau / Gân kheo (Chân trái -> Chân phải)',
      seconds: 120,
      cue: 'Đặt gót chân lên bậc thấp hoặc duỗi thẳng trước mặt, giữ lưng thẳng và gập từ khớp hông đến khi căng nhẹ mặt sau đùi. 60 giây/bên.'
    },
    {
      name: '4. Cơ gập hông (Quỳ 1 gối trái -> phải)',
      seconds: 120,
      cue: 'Quỳ 1 gối trên thảm, chân kia chống vuông góc phía trước. Siết nhẹ mông và đẩy hông về trước cho tới khi giãn sâu mặt trước đùi trên. 60 giây/bên.'
    },
    {
      name: '5. Cơ mông & Cơ hình lê (Tư thế số 4 trái -> phải)',
      seconds: 120,
      cue: 'Nằm ngửa, gác mắt cá chân này lên đùi chân kia tạo hình số 4, kéo nhẹ đùi về phía ngực. Giữ êm 60 giây/bên để giải phóng áp lực lưng dưới.'
    }
  ];

  // 4 Bài Bổ trợ Sức mạnh tại nhà (Trụ cột 2)
  const STRENGTH_EXERCISES = [
    {
      id: 'swing_bridge',
      code: 'Bài 1',
      titleAdvanced: 'Vung ba lô nặng / Tạ chuông (Swings 4x20)',
      titleBeginner: 'Cầu mông kích hoạt cơ sau (Glute Bridge 3x15)',
      setsAdvanced: '4 hiệp x 20 lần (nghỉ 60s)',
      setsBeginner: '3 hiệp x 15 lần (giữ đỉnh 2 giây, nghỉ 45s)',
      muscle: 'Chuỗi cơ sau: Mông, đùi sau, cơ dựng sống (động cơ leo dốc)',
      postureAdvanced: 'Chân rộng hơn vai, giữ lưng thẳng tuyệt đối. Gập hông đẩy mông ra sau (không ngồi xổm sâu), bật mạnh hông về trước để ba lô/tạ bay ngang ngực bằng lực hông, không dùng tay nhấc.',
      postureBeginner: 'Nằm ngửa, co gối đặt bàn chân rộng bằng hông. Nhấn gót chân đẩy hông lên tạo đường thẳng từ vai tới gối, siết chặt cơ mông 2 giây rồi hạ chậm.',
      breathing: 'Hít vào bằng mũi khi hạ tạ/hạ hông — Thở mạnh dứt khoát bằng miệng khi bật hông lên đỉnh.',
      mistakes: 'Cong lưng dưới khi mệt; dùng sức vai kéo tạ lên; ngửa cổ nhìn trần nhà quá mức.'
    },
    {
      id: 'step_ups',
      code: 'Bài 2',
      titleAdvanced: 'Bước lên bậc cầu thang cao hạ chậm 3 giây (Weighted Step-Ups 3x12/chân)',
      titleBeginner: 'Bước lên bậc thấp không tạ hạ chậm 3 giây (Bodyweight Step-Ups 3x10/chân)',
      setsAdvanced: '3 hiệp x 12 lần/chân (đeo ba lô 4-8kg, nghỉ 60s)',
      setsBeginner: '3 hiệp x 10 lần/chân (không tạ, bậc cao 20-30cm, nghỉ 60s)',
      muscle: 'Đùi trước, cơ mông trung bình & khả năng phanh gối khi thả dốc (Eccentric)',
      postureAdvanced: 'Đặt trọn bàn chân trụ lên bậc cầu thang cao (35-45cm). Đạp mạnh bằng gót chân trụ để bước lên trong 1 giây, giữ thăng bằng 1 giây trên đỉnh, rồi hạ chân sau xuống đất thật chậm đếm đủ 3 giây.',
      postureBeginner: 'Chọn bậc cầu thang thấp vững chắc (20-30cm), có tay vịn để giữ thăng bằng. Đạp đều bằng chân trên bậc, hạ chân xuống chậm rãi trong 3 giây.',
      breathing: 'Thở ra khi đạp bước lên — Hít vào đều và chậm trong 3 giây hạ xuống.',
      mistakes: 'Nhún lấy đà bằng chân dưới đất; thả rơi tự do lúc hạ xuống (mất tác dụng bảo vệ gối thả dốc); để đầu gối trụ bị đổ sụp vào trong.'
    },
    {
      id: 'calf_raises',
      code: 'Bài 3',
      titleAdvanced: 'Kiễng gót chân một bên (Single-leg Calf Raises 3x15/chân)',
      titleBeginner: 'Kiễng gót hai chân chậm rãi (Double-leg Calf Raises 3x15)',
      setsAdvanced: '3 hiệp x 15 lần/chân (đứng mép bậc thang, nghỉ 45s)',
      setsBeginner: '3 hiệp x 15 lần (2 chân cùng lúc trên nền phẳng, nghỉ 45s)',
      muscle: 'Cơ bắp chân, gân Achilles và độ ổn định khớp cổ chân trên đường mòn',
      postureAdvanced: 'Đứng 1/3 bàn chân trước trên mép bậc cầu thang, tay vịn nhẹ tường. Đẩy gót lên cao hết biên độ trong 1 giây, giữ 1 giây, hạ gót thấp hơn mép bậc trong 2-3 giây.',
      postureBeginner: 'Đứng 2 chân rộng bằng hông, vịn nhẹ ghế. Kiễng gót lên đều, dồn lực về ngón cái và ngón trỏ (tránh lật cổ chân ra ngoài), hạ chậm.',
      breathing: 'Thở ra khi kiễng gót lên — Hít vào êm khi hạ gót xuống.',
      mistakes: 'Nhấp quá nhanh không kiểm soát; lật cổ chân ra mép ngoài bàn chân; khóa cứng khớp gối.'
    },
    {
      id: 'plank_combo',
      code: 'Bài 4',
      titleAdvanced: 'Tổ hợp Plank chính diện + Plank nghiêng 2 bên (3 vòng x 45s)',
      titleBeginner: 'Tổ hợp Plank chính diện + Plank nghiêng khuỵu gối (3 vòng x 30s)',
      setsAdvanced: '3 vòng: Chính diện 45s -> Nghiêng trái 45s -> Nghiêng phải 45s -> Nghỉ 60s',
      setsBeginner: '3 vòng: Chính diện 30s -> Nghiêng trái 30s -> Nghiêng phải 30s -> Nghỉ 60s',
      muscle: 'Lõi bụng sâu, cơ liên sườn & giữ khung chậu vững khi mệt ở km 30-55',
      postureAdvanced: 'Khuỷu tay đặt thẳng dưới vai. Siết bụng, siết mông để đầu-vai-hông-gót chân thành đường thẳng. Khi Plank nghiêng, đẩy hông cao không để sệ xuống sàn.',
      postureBeginner: 'Tư thế tương tự nhưng có thể chống gối trong bài Plank nghiêng để giảm áp lực và giữ chuẩn đường thẳng thân người.',
      breathing: 'Hít thở đều và nông vào cơ hoành, tuyệt đối không nín thở gây tăng huyết áp.',
      mistakes: 'Võng thắt lưng xuống đất; chổng mông quá cao; rụt vai về phía tai.'
    }
  ];

  // Lăn giãn cơ 15 phút (Foam Rolling — Trụ cột 4)
  const FOAM_ROLLING_STEPS = [
    { name: '1. Bắp chân (Trái 90s -> Phải 90s)', seconds: 180, cue: 'Đặt ống lăn dưới bắp chân, chống tay nâng nhẹ hông, lăn chậm từ cổ chân đến dưới khoeo gối. Dừng lại 15s ở điểm căng tức.' },
    { name: '2. Đùi trước (Trái 2 phút -> Phải 2 phút)', seconds: 240, cue: 'Nằm sấp chống khuỷu tay, lăn chậm từ trên đầu gối lên đến khớp hông. Xoay nhẹ mũi chân ra ngoài và vào trong để phủ đủ cơ đùi.' },
    { name: '3. Dải chậu chày ITB (Trái 2 phút -> Phải 2 phút)', seconds: 240, cue: 'Nằm nghiêng, chống chân trên ra phía trước để giảm bớt trọng lượng. Lăn dọc má ngoài đùi (từ hông đến trên gối 3cm, KHÔNG lăn đè lên khớp gối).' },
    { name: '4. Cơ mông & Cơ hình lê (Trái 2 phút -> Phải 2 phút)', seconds: 240, cue: 'Ngồi lên ống lăn, gác mắt cá chân phải lên gối trái, nghiêng mông phải lên ống lăn và di chuyển chậm rãi giải tỏa điểm tắc sâu.' }
  ];

  // Cẩm nang kỹ thuật chạy trực quan (Trụ cột 1)
  const TECHNIQUES = [
    {
      id: 'arms',
      title: '1. Kỹ thuật đánh tay tiết kiệm sức',
      badge: 'Giữ nhịp guồng chân',
      points: [
        'Gập khuỷu tay khoảng 85–90°, bàn tay nắm hờ như đang cầm nhẹ vỏ trứng (không nắm chặt gây gồng vai).',
        'Đánh tay dọc theo trục thân từ hông ra phía sau, tuyệt đối không vung chéo qua đường giữa ngực.',
        'Thả lỏng hai vai xuống thấp; khi lên dốc đánh tay gọn và mạnh hơn để kéo nhịp chân.'
      ]
    },
    {
      id: 'lean',
      title: '2. Độ ngả người chuẩn từ cổ chân',
      badge: 'Tận dụng trọng lực',
      points: [
        'Giữ trục Đầu – Vai – Hông – Cổ chân trên một đường thẳng, hơi ngả cả thân về trước 5–8° từ khớp cổ chân.',
        'Tuyệt đối KHÔNG gập gãy ngang thắt lưng (gây đau lưng và bó hẹp nhịp thở cơ hoành).',
        'Mắt nhìn xa về phía trước 15–20m trên đường bằng, và nhìn trước 3–5m khi chạy đường mòn có đá rễ.'
      ]
    },
    {
      id: 'powerhike',
      title: '3. Power Hike leo dốc (Vũ khí Ultra Trail)',
      badge: 'Tiết kiệm 25% nhịp tim',
      points: [
        'Chuyển ngay sang Power Hike khi độ dốc > 10–12% hoặc nhịp tim vượt ngưỡng chạy bền.',
        'Sải bước ngắn và đều, ĐẶT CẢ BÀN CHÂN bám đất (không kiễng mũi chân liên tục làm nhanh cháy bắp chân).',
        'Chống hai lòng bàn tay lên phần cơ ngay trên đầu gối (không ấn vào khớp gối) đẩy nhịp nhàng, hoặc dùng gậy đẩy đều theo nhịp 2 bước.'
      ]
    },
    {
      id: 'downhill',
      title: '4. Thả dốc an toàn không chùn gối',
      badge: 'Bảo vệ đùi trước & khớp gối',
      points: [
        'Bước thật ngắn, guồng chân nhanh (180+ bước/phút) và đáp nhẹ bằng giữa bàn chân ngay dưới trọng tâm cơ thể.',
        'KHÔNG duỗi thẳng chân vươn ra trước phanh bằng gót (tạo lực giật phá hủy cơ đùi trước và khớp gối).',
        'Thả lỏng cánh tay mở nhẹ sang hai bên giữ thăng bằng; đầu gối hơi mềm đóng vai trò giảm xóc tự nhiên.'
      ]
    }
  ];

  // Thực đơn Dinh dưỡng (Trụ cột 3)
  const NUTRITION_PLANS = {
    slowcarb: {
      name: 'Slow-Carb 6 ngày thuần Việt + 1 Ngày ăn xả (Cheat Day)',
      summary: 'Giúp cơ thể học đốt mỡ hiệu quả cho đường dài, ổn định đường huyết suốt ngày làm việc và tối ưu trọng lượng thi đấu.',
      rules: [
        'Quy tắc 30/30 buổi sáng: Nạp ít nhất 30g đạm trong vòng 30 phút sau khi thức dậy (ví dụ: 3 quả trứng + 100g ức gà/đậu phụ).',
        'Công thức 3 phần mỗi bữa: Đạm nạc (trứng, ức gà, cá, thịt bò nạc, đậu phụ) + Họ đậu (đậu đen, đậu gà, đậu lăng, đậu đỏ) + Rau xanh đậm không giới hạn.',
        '6 ngày trong tuần tránh: Cơm trắng, bún/phở trắng, bánh mì trắng, đường tinh luyện, nước ngọt có đường.',
        'Ngày ăn xả (Cheat Day): Sau buổi chạy dài cuối tuần — ăn thoải mái món yêu thích (phở, cơm, trái cây, bánh) để nạp đầy glycogen và kích hoạt hormone leptin.'
      ],
      meals: [
        { time: 'Bữa sáng (trong 30p)', menu: '3 quả trứng ốp la ít dầu + 100g đậu phụ áp chảo (hoặc 100g ức gà luộc) + 1/2 bát đậu đen ninh mềm + rau cải luộc. (~34g đạm)' },
        { time: 'Bữa trưa văn phòng', menu: '150g cá thu sốt cà không đường (hoặc thịt gà xào sả ớt) + 1 bát canh đậu đỏ/đậu gà hầm rau củ + 1 đĩa lớn rau muống/bông cải xanh luộc.' },
        { time: 'Bữa phụ chiều (trước tập 90p)', menu: '1 nắm nhỏ hạt hạnh nhân/đậu phộng rang (25g) + 1 quả trứng luộc hoặc 1 hộp sữa đậu nành không đường.' },
        { time: 'Bữa tối nhẹ nhàng', menu: '150g thịt bò nạc áp chảo (hoặc tôm hấp) + 1/2 bát đậu lăng/đậu xanh bỏ vỏ hấp + salad dưa leo, cà chua, dầu ô liu.' }
      ]
    },
    balanced: {
      name: 'Thực đơn Cân bằng thuần Việt (Cho người mới / Chạy tốc độ cao)',
      summary: 'Cung cấp nguồn tinh bột hấp thụ chậm ổn định cùng đạm chất lượng cao, thân thiện cho người mới làm quen vận động hoặc đang tập khối lượng tốc độ cao.',
      rules: [
        'Vẫn giữ thói quen ăn sáng giàu đạm (25–30g đạm) để giữ cơ bắp khỏe và không tụt năng lượng giữa buổi sáng.',
        'Ưu tiên tinh bột hấp thụ chậm: Gạo lứt, khoai lang, yến mạch, bún gạo lứt thay cho đồ ngọt và thức ăn nhanh.',
        'Phân bổ đĩa ăn chuẩn runner: 1/2 rau củ đa màu sắc + 1/4 đạm nạc + 1/4 tinh bột tốt (tăng lên 1/3 tinh bột vào ngày trước buổi chạy dài).',
        'Uống đủ 2–2,5 lít nước lọc rải đều trong ngày (chưa tính lượng nước bù khi chạy).'
      ],
      meals: [
        { time: 'Bữa sáng', menu: '2 quả trứng luộc + 1 củ khoai lang nhỏ (150g) hoặc 1 bát yến mạch nấu sữa không đường + 1/2 quả chuối.' },
        { time: 'Bữa trưa văn phòng', menu: '1 bát cơm gạo lứt (hoặc 1 bát cơm trắng nhỏ) + 150g ức gà/cá kho nhạt + 1 đĩa lớn rau luộc chấm muối vừng.' },
        { time: 'Bữa phụ chiều (trước tập 60-90p)', menu: '1 quả chuối tiêu chín + 1 hũ sữa chua không đường (hoặc 1 lát bánh mì nguyên cám).' },
        { time: 'Bữa tối phục hồi', menu: '1/2 bát cơm gạo lứt + 150g cá hồi/thịt nạc vai/đậu phụ sốt nấm + canh bí đỏ hoặc canh rau ngót.' }
      ]
    }
  };

  // Checklist buổi tối (Trụ cột 4)
  const EVENING_CHECKLIST = [
    { id: 'blue_light', label: 'Ngắt ánh sáng xanh (điện thoại, máy tính, TV) trước giờ ngủ 45 phút', note: 'Đọc sách giấy hoặc nghe nhạc nhẹ giúp tăng melatonin tự nhiên.' },
    { id: 'cool_room', label: 'Giữ phòng ngủ mát mẻ 18–20°C, tối hoàn toàn và yên tĩnh', note: 'Nhiệt độ lõi cơ thể hạ nhẹ giúp vào giấc ngủ sâu nhanh hơn.' },
    { id: 'no_caffeine', label: 'Không dùng cà phê / trà đặc sau 14:00, ăn tối xong trước ngủ ít nhất 2,5 tiếng', note: 'Tránh nhịp tim nghỉ ban đêm bị đẩy cao.' },
    { id: 'sleep_target', label: 'Đặt mục tiêu ngủ đủ 7–8 tiếng phục hồi cơ bắp & nội tiết', note: 'Hormone tăng trưởng sửa chữa sợi cơ mạnh nhất trong 3 giờ ngủ sâu đầu tiên.' }
  ];

  // Mẫu cài sẵn (Preset) theo yêu cầu
  function createUltra55PresetProfile(todayStr) {
    const start = new Date(todayStr + 'T00:00:00');
    const race = new Date(start.getTime() + 91 * 86400000); // Đúng 13 tuần (91 ngày)
    const yyyy = race.getFullYear();
    const mm = String(race.getMonth() + 1).padStart(2, '0');
    const dd = String(race.getDate()).padStart(2, '0');
    return {
      id: 'preset_ultra55_med_13w',
      name: 'Ultra Trail 55km dưới 11 giờ (13 tuần - MED 4 buổi/tuần)',
      isPreset: true,
      distanceId: 'ultra55',
      goalTime: 'Dưới 11 giờ',
      startDate: todayStr,
      raceDate: `${yyyy}-${mm}-${dd}`,
      level: 'advanced',
      sessionsPerWeek: 4,
      longRunDay: 0, // Chủ nhật
      terrain: 'trail',
      easyHr: 135,
      philosophy: 'med',
      nutritionMode: 'slowcarb',
      injuries: []
    };
  }

  return {
    DISTANCES,
    LEVELS,
    TERRAINS,
    PHILOSOPHIES,
    INJURIES,
    WARMUP_STEPS,
    COOLDOWN_STEPS,
    STRENGTH_EXERCISES,
    FOAM_ROLLING_STEPS,
    TECHNIQUES,
    NUTRITION_PLANS,
    EVENING_CHECKLIST,
    createUltra55PresetProfile
  };
})();
