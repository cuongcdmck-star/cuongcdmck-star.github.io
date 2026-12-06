/* =========================================================
   STEM Studio 11 — Default Data (Knowledge Base & Questions)
   ========================================================= */
window.STEM_DATA = {
  SUBJECT_LABELS: {
    chem: "🧪 Hóa học 11",
    phys: "⚡ Vật lý 11",
    bio: "🧬 Sinh học 11"
  },

  FOCUS_TOPICS: [
    { id: "kb-chem-1", subject: "chem", title: "Nitrogen, Ammonia & Hiện tượng phú dưỡng", tag: "Hóa 11 · Chương 2" },
    { id: "kb-chem-2", subject: "chem", title: "Sulfur, SO₂, Mưa acid & H₂SO₄ đặc", tag: "Hóa 11 · Chương 2" },
    { id: "kb-chem-3", subject: "chem", title: "Đại cương Hóa hữu cơ & Đọc phổ hồng ngoại (IR)", tag: "Hóa 11 · Chương 3" },
    { id: "kb-chem-4", subject: "chem", title: "Phương pháp tách biệt & tinh chế hợp chất hữu cơ", tag: "Hóa 11 · Chương 3" },
    { id: "kb-phys-1", subject: "phys", title: "Dao động điều hòa, Con lắc & Năng lượng", tag: "Vật lý 11 · Chương 1" },
    { id: "kb-bio-1", subject: "bio", title: "Quang hợp (C3, C4, CAM) & Hô hấp ở thực vật", tag: "Sinh 11 · Chương 1" }
  ],

  DEFAULT_KNOWLEDGE: [
    {
      id: "kb-chem-1",
      subject: "chem",
      chapter: "Chương 2: Nitrogen – Sulfur",
      title: "Nitrogen, Ammonia (NH₃) và Muối Ammonium",
      status: "review",
      summary: "Đơn chất $\\text{N}_2$ rất trơ ở nhiệt độ thường nhờ liên kết ba bền vững ($\\text{N}\\equiv\\text{N}$, $E_b = 945\\text{ kJ/mol}$). Ammonia ($\\text{NH}_3$) có tính base yếu và tính khử mạnh.",
      formulas: [
        "Tổng hợp ammonia (Haber-Bosch): $\\text{N}_2(g) + 3\\text{H}_2(g) \\xrightleftharpoons{t^\\circ, p, \\text{Fe}} 2\\text{NH}_3(g) \\quad (\\Delta_r H^\\circ_{298} = -91,8\\text{ kJ})$",
        "Tính base của $\\text{NH}_3$: $\\text{NH}_3 + \\text{H}_2\\text{O} \\rightleftharpoons \\text{NH}_4^+ + \\text{OH}^-$ (làm quỳ tím ẩm hóa xanh)",
        "Tính khử của $\\text{NH}_3$: $4\\text{NH}_3 + 3\\text{O}_2 \\xrightarrow{t^\\circ} 2\\text{N}_2 + 6\\text{H}_2\\text{O}$ ; $4\\text{NH}_3 + 5\\text{O}_2 \\xrightarrow{\\text{Pt}, t^\\circ} 4\\text{NO} + 6\\text{H}_2\\text{O}$ (Ostwald)",
        "Tạo đạm nitrate tự nhiên (khi có sấm sét ~3000°C): $\\text{N}_2 \\xrightarrow{+\\text{O}_2} \\text{NO} \\xrightarrow{+\\text{O}_2} \\text{NO}_2 \\xrightarrow{+\\text{O}_2 + \\text{H}_2\\text{O}} \\text{HNO}_3$",
        "Nhận biết ion $\\text{NH}_4^+$: Tác dụng dung dịch kiềm ($\\text{NaOH}, \\text{Ba(OH)}_2$) đun nhẹ $\\rightarrow$ khí $\\text{NH}_3$ mùi khai, làm xanh quỳ tím ẩm."
      ],
      traps: [
        "Chất xúc tác $\\text{Fe}$ chỉ tăng tốc độ phản ứng, KHÔNG làm chuyển dịch cân bằng tổng hợp $\\text{NH}_3$.",
        "KHÔNG dùng $\\text{H}_2\\text{SO}_4$ đặc để làm khô khí $\\text{NH}_3$ ẩm vì chúng phản ứng tạo muối $(\\text{NH}_4)_2\\text{SO}_4$.",
        "Hiện tượng phú dưỡng do dư thừa dinh dưỡng chứa Nitrogen ($\\text{NO}_3^-, \\text{NH}_4^+$) và Phosphorus ($\\text{PO}_4^{3-}$) gây tảo nở hoa, thiếu $\\text{O}_2$ hòa tan."
      ],
      example: "Nhiệt phân $\\text{NH}_4\\text{HCO}_3$ dùng làm bột nở bánh: $\\text{NH}_4\\text{HCO}_3 \\xrightarrow{t^\\circ} \\text{NH}_3\\uparrow + \\text{CO}_2\\uparrow + \\text{H}_2\\text{O}\\uparrow$. Trong khi $\\text{NH}_4\\text{NO}_3$ dễ gây cháy nổ khi lưu trữ do nhiệt phân tỏa nhiệt mạnh tạo $\\text{N}_2\\text{O}$."
    },
    {
      id: "kb-chem-2",
      subject: "chem",
      chapter: "Chương 2: Nitrogen – Sulfur",
      title: "Sulfur, SO₂, Mưa acid và Sulfuric acid (H₂SO₄)",
      status: "review",
      summary: "Sulfur ($\\text{S}_8$, mạch vòng) và $\\text{SO}_2$ ($\\text{S}^{+4}$) đều có số oxi hóa trung gian nên vừa có tính oxi hóa, vừa có tính khử. $\\text{H}_2\\text{SO}_4$ đặc có tính oxi hóa mạnh và tính háo nước.",
      formulas: [
        "$\\text{SO}_2$ thể hiện tính khử: $\\text{SO}_2 + \\text{Br}_2 + 2\\text{H}_2\\text{O} \\rightarrow \\text{H}_2\\text{SO}_4 + 2\\text{HBr}$ (làm mất màu nước bromine)",
        "$\\text{SO}_2$ thể hiện tính oxi hóa: $\\text{SO}_2 + 2\\text{H}_2\\text{S} \\rightarrow 3\\text{S}\\downarrow + 2\\text{H}_2\\text{O}$ (kết tủa vàng)",
        "Sản xuất $\\text{H}_2\\text{SO}_4$ tiếp xúc: $\\text{FeS}_2 \\rightarrow 2\\text{SO}_2 \\xrightarrow{\\text{V}_2\\text{O}_5, 450^\\circ\\text{C}} 2\\text{SO}_3 \\xrightarrow{+\\text{H}_2\\text{SO}_4\\text{ đặc}} \\text{Oleum } (\\text{H}_2\\text{SO}_4 \\cdot n\\text{SO}_3) \\xrightarrow{+\\text{H}_2\\text{O}} \\text{H}_2\\text{SO}_4$",
        "$\\text{H}_2\\text{SO}_4$ đặc nóng + Kim loại (trừ $\\text{Au}, \\text{Pt}$): $\\text{Cu} + 2\\text{H}_2\\text{SO}_4(\\text{đặc}) \\xrightarrow{t^\\circ} \\text{CuSO}_4 + \\text{SO}_2\\uparrow + 2\\text{H}_2\\text{O}$ ; $2\\text{Fe} + 6\\text{H}_2\\text{SO}_4(\\text{đặc}) \\xrightarrow{t^\\circ} \\text{Fe}_2(\\text{SO}_4)_3 + 3\\text{SO}_2\\uparrow + 6\\text{H}_2\\text{O}$",
        "Tính háo nước (than hóa đường saccharose): $\\text{C}_{12}\\text{H}_{22}\\text{O}_{11} \\xrightarrow{\\text{H}_2\\text{SO}_4\\text{ đặc}} 12\\text{C} + 11\\text{H}_2\\text{O}$ (sau đó $\\text{C}$ tiếp tục phản ứng tạo khí $\\text{CO}_2, \\text{SO}_2$ đẩy cột than xốp trào lên)."
      ],
      traps: [
        "$\text{Al}, \\text{Fe}, \\text{Cr}$ bị THỤ ĐỘNG HÓA trong $\\text{H}_2\\text{SO}_4$ đặc, NGUỘI (nhưng phản ứng mạnh khi đun nóng!).",
        "Pha loãng $\\text{H}_2\\text{SO}_4$ đặc: Luôn rót TỪ TỪ ACID VÀO NƯỚC và khuấy đều, tuyệt đối không làm ngược lại.",
        "Bỏng $\\text{H}_2\\text{SO}_4$ đặc: Rửa ngay bằng thật nhiều nước sạch, sau đó có thể rửa bằng dung dịch $\\text{NaHCO}_3$ loãng (KHÔNG dùng $\\text{NaOH}$)."
      ],
      example: "Nhận biết ion $\\text{SO}_4^{2-}$ bằng dung dịch $\\text{BaCl}_2$ hoặc $\\text{Ba(OH)}_2$ $\\rightarrow$ kết tủa trắng $\\text{BaSO}_4$ không tan trong acid mạnh. Tác nhân chính gây mưa acid ($\\text{pH} < 5,6$) là $\\text{SO}_2$ và $\\text{NO}_x$."
    },
    {
      id: "kb-chem-3",
      subject: "chem",
      chapter: "Chương 3: Đại cương Hóa hữu cơ",
      title: "Phân loại Hợp chất hữu cơ & Phổ hồng ngoại (IR)",
      status: "review",
      summary: "Hợp chất hữu cơ chia thành Hydrocarbon (chỉ chứa C, H) và Dẫn xuất hydrocarbon (có thêm O, N, Cl...). Phổ hồng ngoại (IR) dùng để xác định sự có mặt của các nhóm chức.",
      formulas: [
        "Nhóm $-\\text{OH}$ (alcohol): peak mạnh, rộng, tù ở vùng $3650 - 3200\\text{ cm}^{-1}$ (không có $\\text{C=O}$).",
        "Nhóm $-\\text{COOH}$ (carboxylic acid): gồm peak $\\text{O–H}$ rất rộng ở $3300 - 2500\\text{ cm}^{-1}$ VÀ peak $\\text{C=O}$ nhọn ở $1760 - 1690\\text{ cm}^{-1}$.",
        "Nhóm $-\\text{CHO}$ (aldehyde): peak $\\text{C=O}$ ở $1740 - 1685\\text{ cm}^{-1}$ VÀ cặp đôi peak $\\text{C–H}$ đặc trưng ở $2830 - 2695\\text{ cm}^{-1}$.",
        "Nhóm $-\\text{COO}-$ (ester) & $\\text{C=O}$ (ketone): CÓ peak $\\text{C=O}$ nhọn ở $1750 - 1666\\text{ cm}^{-1}$, KHÔNG có peak $\\text{O–H}$ và KHÔNG có cặp peak $\\text{C–H}$ của aldehyde."
      ],
      traps: [
        "Các chất vô cơ chứa carbon như $\\text{CO}, \\text{CO}_2, \\text{Na}_2\\text{CO}_3, \\text{CaC}_2$ KHÔNG phải hợp chất hữu cơ.",
        "Phản ứng hữu cơ thường xảy ra chậm, không hoàn toàn (thuận nghịch) và không theo một hướng nhất định (ví dụ phản ứng ester hóa tạo hỗn hợp gồm cả acid, alcohol và ester)."
      ],
      example: "Phân biệt 3 đồng phân $\\text{C}_3\\text{H}_6\\text{O}$: Propanal có cặp peak $2820, 2720\\text{ cm}^{-1}$; Acetone chỉ có peak $1715\\text{ cm}^{-1}$; Prop-2-en-1-ol có peak rộng $3350\\text{ cm}^{-1}$ và không có peak $1700-1750\\text{ cm}^{-1}$."
    },
    {
      id: "kb-chem-4",
      subject: "chem",
      chapter: "Chương 3: Đại cương Hóa hữu cơ",
      title: "Các phương pháp tách biệt & tinh chế hợp chất hữu cơ",
      status: "review",
      summary: "Bốn phương pháp cốt lõi dựa trên tính chất vật lý khác nhau: Chưng cất (nhiệt độ sôi), Chiết (độ tan trong 2 dung môi không trộn lẫn), Kết tinh (độ tan theo nhiệt độ), Sắc kí cột (phân bố pha động/pha tĩnh).",
      formulas: [
        "Chưng cất: Dựa vào sự khác nhau về NHIỆT ĐỘ SÔI (Ví dụ: nấu rượu gạo thủ công, chưng cất lôi cuốn hơi nước tách tinh dầu sả/bưởi). Chất có nhiệt độ sôi thấp hơn bay hơi trước.",
        "Chiết lỏng – lỏng: Dùng phễu chiết tách 2 chất lỏng không trộn lẫn (Ví dụ: dùng hexane tách $\\beta$-carotene từ nước ép cà rốt; lớp nhẹ hơn nổi trên, mở khóa xả lớp dưới trước).",
        "Chiết lỏng – rắn: Dùng dung môi lỏng hòa tan chất hữu cơ ra khỏi hỗn hợp rắn (Ví dụ: ngâm rượu thuốc từ dược liệu).",
        "Kết tinh: Dựa vào sự thay đổi độ tan của chất rắn theo nhiệt độ (Ví dụ: làm đường cát từ nước mía, tinh chế đường đỏ thành đường trắng bằng than hoạt tính)."
      ],
      traps: [
        "Trong thí nghiệm chưng cất, đá bọt giúp chất lỏng sôi đều, tránh quá nhiệt trào bọt.",
        "Không phải mọi hỗn hợp lỏng có nhiệt độ sôi khác nhau đều tách được bằng chưng cất thường (nếu chênh lệch nhiệt độ sôi quá nhỏ hoặc tạo hỗn hợp đẳng phí phải dùng chưng cất phân đoạn).",
        "Hexane nhẹ hơn nước ($D < 1\\text{ g/mL}$) nên nổi ở lớp TRÊN trong phễu chiết."
      ],
      example: "Khi tinh chế đường đỏ: hòa tan trong nước nóng và lọc nóng để đường tan tối đa và tránh kết tinh ngay trên giấy lọc; than hoạt tính có vai trò hấp phụ chất màu."
    },
    {
      id: "kb-phys-1",
      subject: "phys",
      chapter: "Chương 1: Dao động",
      title: "Dao động điều hòa, Con lắc & Năng lượng dao động",
      status: "review",
      summary: "Phương trình li độ dạng hàm cosin theo thời gian. Vận tốc sớm pha $\\frac{\\pi}{2}$ so với li độ, gia tốc ngược pha ($\\pi$) so với li độ.",
      formulas: [
        "Phương trình: $x = A\\cos(\\omega t + \\varphi)$ ; $v = -\\omega A\\sin(\\omega t + \\varphi)$ ; $a = -\\omega^2 x$",
        "Hệ thức độc lập thời gian: $A^2 = x^2 + \\frac{v^2}{\\omega^2}$ ; $\\frac{v^2}{v_{\\max}^2} + \\frac{a^2}{a_{\\max}^2} = 1$",
        "Chu kì con lắc lò xo: $T = 2\\pi\\sqrt{\\frac{m}{k}}$ ; Con lắc đơn: $T = 2\\pi\\sqrt{\\frac{l}{g}}$",
        "Cơ năng: $W = W_đ + W_t = \\frac{1}{2}m\\omega^2 A^2 = \\frac{1}{2}kA^2$ (bảo toàn khi không có ma sát)."
      ],
      traps: [
        "Tần số góc của động năng và thế năng bằng $2\\omega$ (chu kì $T' = T/2$).",
        "Cộng hưởng cơ xảy ra khi tần số lực cưỡng bức bằng tần số dao động riêng ($f = f_0$), biên độ đạt cực đại."
      ],
      example: "Vật dao động với $A = 4\\text{ cm}, \\omega = 5\\text{ rad/s}$. Tại $x = 2\\text{ cm}$, tốc độ $|v| = \\omega\\sqrt{A^2 - x^2} = 5\\sqrt{16 - 4} = 10\\sqrt{3}\\text{ cm/s}$."
    },
    {
      id: "kb-bio-1",
      subject: "bio",
      chapter: "Chương 1: Trao đổi chất ở sinh vật",
      title: "Quang hợp (C3, C4, CAM) và Hô hấp ở thực vật",
      status: "review",
      summary: "Quang hợp chuyển hóa quang năng thành hóa năng tích lũy trong hợp chất hữu cơ gồm Pha sáng (màng thylakoid) và Pha tối / Chu trình Calvin (chất nền stroma).",
      formulas: [
        "Phương trình quang hợp: $6\\text{CO}_2 + 12\\text{H}_2\\text{O} \\xrightarrow{\\text{AS, diệp lục}} \\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2 + 6\\text{H}_2\\text{O}$",
        "Sản phẩm pha sáng cung cấp cho pha tối: $\\text{ATP}$ và $\\text{NADPH}$ (Oxy giải phóng có nguồn gốc từ $\\text{H}_2\\text{O}$).",
        "Thực vật C3 (lúa, khoai): chất nhận $\\text{CO}_2$ là RuBP (5C), sản phẩm đầu tiên 3-PGA (3C).",
        "Thực vật C4 (ngô, mía) & CAM (dứa, xương rồng): chất nhận $\\text{CO}_2$ đầu tiên là PEP (3C), sản phẩm đầu tiên OAA (4C)."
      ],
      traps: [
        "C4 phân tách 2 lần cố định $\\text{CO}_2$ theo KHÔNG GIAN (tế bào mô giậu và tế bào bao bó mạch); CAM phân tách theo THỜI GIAN (khí khổng mở ban đêm, đóng ban ngày để tiết kiệm nước).",
        "Bảo quản nông sản cần giảm cường độ hô hấp bằng cách giảm nhiệt độ, giảm độ ẩm (phơi khô) và tăng nồng độ $\\text{CO}_2$ hợp lý."
      ],
      example: "Thực vật C4 có năng suất sinh học cao hơn C3 vì không có hô hấp sáng, điểm bão hòa ánh sáng cao hơn và nhu cầu nước thấp hơn."
    }
  ],

  DEFAULT_QUESTIONS: {
    mcq: [
      {
        id: "mcq-1",
        subject: "chem",
        topic: "Nitrogen – Ammonia",
        stem: "Ở điều kiện thường, đơn chất nitrogen ($\\text{N}_2$) khá trơ. Nitrogen chỉ phản ứng trực tiếp với oxygen ở điều kiện nào sau đây?",
        options: ["Nhiệt độ thường.", "Khoảng $3000^\\circ\\text{C}$ hoặc có tia lửa điện.", "Có xúc tác bột $\\text{Fe}$, $450^\\circ\\text{C}$.", "Có ánh sáng mặt trời."],
        answer: 1,
        explanation: "Phân tử $\\text{N}_2$ có liên kết ba bền vững ($E_b = 945\\text{ kJ/mol}$), chỉ phản ứng với $\\text{O}_2$ ở khoảng $3000^\\circ\\text{C}$ hoặc khi có tia lửa điện (sấm sét) tạo khí $\\text{NO}$."
      },
      {
        id: "mcq-2",
        subject: "chem",
        topic: "Sulfur – SO₂",
        stem: "Sulfur dioxide ($\\text{SO}_2$) thể hiện tính khử trong phản ứng nào sau đây?",
        options: [
          "$\\text{SO}_2 + 2\\text{NaOH} \\rightarrow \\text{Na}_2\\text{SO}_3 + \\text{H}_2\\text{O}$",
          "$\\text{SO}_2 + 2\\text{H}_2\\text{S} \\rightarrow 3\\text{S} + 2\\text{H}_2\\text{O}$",
          "$\\text{SO}_2 + \\text{Br}_2 + 2\\text{H}_2\\text{O} \\rightarrow \\text{H}_2\\text{SO}_4 + 2\\text{HBr}$",
          "$\\text{SO}_2 + \\text{CaO} \\xrightarrow{t^\\circ} \\text{CaSO}_3$"
        ],
        answer: 2,
        explanation: "Trong phản ứng với nước bromine, số oxi hóa của lưu huỳnh tăng từ $+4$ (trong $\\text{SO}_2$) lên $+6$ (trong $\\text{H}_2\\text{SO}_4$) nên $\\text{SO}_2$ đóng vai trò chất khử."
      },
      {
        id: "mcq-3",
        subject: "chem",
        topic: "Sulfuric acid",
        stem: "Cho vài giọt dung dịch $\\text{H}_2\\text{SO}_4$ đặc vào cốc đựng đường saccharose ($\\text{C}_{12}\\text{H}_{22}\\text{O}_{11}$). Hiện tượng quan sát được là",
        options: [
          "Đường tan hoàn toàn tạo dung dịch trong suốt.",
          "Đường hóa đen, khối chất xốp trào lên và có khí thoát ra.",
          "Xuất hiện kết tủa trắng.",
          "Không có hiện tượng gì."
        ],
        answer: 1,
        explanation: "$\\text{H}_2\\text{SO}_4$ đặc có tính háo nước làm than hóa đường thành carbon màu đen, sau đó $\\text{C}$ bị oxi hóa tạo khí $\\text{CO}_2$ và $\\text{SO}_2$ đẩy khối than xốp trào lên."
      },
      {
        id: "mcq-4",
        subject: "chem",
        topic: "Phổ hồng ngoại IR",
        stem: "Phổ hồng ngoại (IR) của chất nào sau đây có peak hấp thụ mạnh, tù trong khoảng $3650 - 3200\\text{ cm}^{-1}$ và KHÔNG có peak trong khoảng $1780 - 1650\\text{ cm}^{-1}$?",
        options: ["$\\text{CH}_3\\text{COOH}$", "$\\text{CH}_3\\text{COCH}_3$", "$\\text{CH}_3\\text{COOCH}_3$", "$\\text{CH}_3\\text{CH}_2\\text{CH}_2\\text{OH}$"],
        answer: 3,
        explanation: "Peak mạnh, tù ở $3650 - 3200\\text{ cm}^{-1}$ là của liên kết $\\text{O–H}$ (alcohol), không có peak $\\text{C=O}$ ($1780 - 1650\\text{ cm}^{-1}$) nên loại acid, ketone và ester."
      },
      {
        id: "mcq-5",
        subject: "chem",
        topic: "Tách biệt & Tinh chế",
        stem: "Phương pháp tách chất nào dựa vào sự khác nhau về độ tan của chất rắn theo nhiệt độ?",
        options: ["Chưng cất.", "Kết tinh.", "Chiết.", "Sắc kí cột."],
        answer: 1,
        explanation: "Kết tinh dựa trên sự khác nhau về độ tan và sự thay đổi độ tan của các chất rắn theo nhiệt độ."
      },
      {
        id: "mcq-6",
        subject: "chem",
        topic: "Nhiệt phản ứng",
        stem: "Cho phản ứng $2\\text{NO}(g) + \\text{O}_2(g) \\rightarrow 2\\text{NO}_2(g)$. Biết $\\Delta_f H^\\circ_{298}$ của $\\text{NO}(g)$ và $\\text{NO}_2(g)$ lần lượt là $91,3\\text{ kJ/mol}$ và $33,1\\text{ kJ/mol}$. Biến thiên enthalpy chuẩn của phản ứng bằng bao nhiêu?",
        options: ["$+116,4\\text{ kJ}$", "$-58,2\\text{ kJ}$", "$-116,4\\text{ kJ}$", "$-124,6\\text{ kJ}$"],
        answer: 2,
        explanation: "$\\Delta_r H^\\circ_{298} = 2\\times(33,1) - [2\\times(91,3) + 0] = 66,2 - 182,6 = -116,4\\text{ kJ}$."
      },
      {
        id: "mcq-7",
        subject: "phys",
        topic: "Dao động điều hòa",
        stem: "Một vật dao động điều hòa theo phương trình $x = 6\\cos(4\\pi t + \\frac{\\pi}{3})\\text{ (cm)}$. Chu kì dao động của vật là",
        options: ["$0,25\\text{ s}$", "$0,5\\text{ s}$", "$2\\text{ s}$", "$4\\text{ s}$"],
        answer: 1,
        explanation: "Từ phương trình ta có $\\omega = 4\\pi\\text{ rad/s} \\implies T = \\frac{2\\pi}{\\omega} = \\frac{2\\pi}{4\\pi} = 0,5\\text{ s}$."
      },
      {
        id: "mcq-8",
        subject: "bio",
        topic: "Quang hợp",
        stem: "Ở thực vật CAM (như dứa, xương rồng), khí khổng mở vào ban đêm nhằm mục đích chính là",
        options: [
          "Hấp thụ ánh sáng mạnh hơn.",
          "Tăng cường thoát hơi nước làm mát lá.",
          "Lấy $\\text{CO}_2$ đồng thời hạn chế tối đa sự mất nước vào ban ngày.",
          "Thải khí $\\text{O}_2$ vào ban đêm."
        ],
        answer: 2,
        explanation: "Thực vật CAM sống ở môi trường khô hạn nên đóng khí khổng ban ngày để chống mất nước và mở vào ban đêm để lấy $\\text{CO}_2$ tích trữ dạng acid hữu cơ."
      }
    ],

    tf: [
      {
        id: "tf-1",
        subject: "chem",
        topic: "Chiết lỏng – lỏng",
        stem: "Tiến hành tách $\\beta$-carotene từ nước ép cà rốt: cho $20\\text{ mL}$ nước ép cà rốt vào phễu chiết, thêm $20\\text{ mL}$ hexane, lắc đều khoảng 2 phút rồi để yên cho chất lỏng tách thành hai lớp. Xét các phát biểu sau:",
        statements: [
          { text: "a) Hexane được chọn làm dung môi chiết vì không trộn lẫn với nước và hòa tan tốt $\\beta$-carotene.", answer: true, explain: "Đúng. Dung môi chiết phải không trộn lẫn với pha nước và hòa tan tốt chất cần tách." },
          { text: "b) Sau khi để yên, lớp hexane nằm ở phía dưới phễu chiết.", answer: false, explain: "Sai. Hexane có khối lượng riêng nhỏ hơn nước ($D \\approx 0,65\\text{ g/mL}$) nên nổi ở phía TRÊN." },
          { text: "c) Sau khi chiết, lớp hexane có màu cam đậm hơn so với trước khi chiết.", answer: true, explain: "Đúng. $\\beta$-carotene (màu cam) chuyển từ nước ép cà rốt sang lớp dung môi hexane." },
          { text: "d) Thí nghiệm trên áp dụng phương pháp chiết lỏng – rắn.", answer: false, explain: "Sai. Cả nước ép cà rốt và hexane đều ở thể lỏng nên đây là chiết lỏng – lỏng." }
        ]
      },
      {
        id: "tf-2",
        subject: "chem",
        topic: "Sulfur dioxide",
        stem: "Sulfur dioxide ($\\text{SO}_2$) sinh ra chủ yếu từ quá trình đốt nhiên liệu hóa thạch, luyện quặng sulfide và hoạt động núi lửa. Xét các phát biểu sau về $\\text{SO}_2$:",
        statements: [
          { text: "a) $\\text{SO}_2$ là chất khí không màu, mùi hắc, nặng hơn không khí.", answer: true, explain: "Đúng. $M_{\\text{SO}_2} = 64 > 29$ nên nặng hơn không khí." },
          { text: "b) Trong $\\text{SO}_2$, sulfur có số oxi hóa $+4$ nên $\\text{SO}_2$ vừa có tính oxi hóa, vừa có tính khử.", answer: true, explain: "Đúng. Số oxi hóa $+4$ là mức trung gian giữa $-2, 0$ và $+6$." },
          { text: "c) Dẫn khí $\\text{SO}_2$ vào nước bromine thấy màu dung dịch nhạt dần, trong phản ứng này $\\text{SO}_2$ thể hiện tính oxi hóa.", answer: false, explain: "Sai. $\\text{SO}_2$ tăng số oxi hóa từ $+4$ lên $+6$ nên thể hiện tính KHỬ." },
          { text: "d) $\\text{SO}_2$ được dùng để tẩy trắng bột giấy và chống nấm mốc cho lương thực, thực phẩm.", answer: true, explain: "Đúng. Đây là ứng dụng quan trọng của $\\text{SO}_2$ trong công nghiệp." }
        ]
      },
      {
        id: "tf-3",
        subject: "phys",
        topic: "Sóng cơ & Giao thoa",
        stem: "Một sóng cơ truyền dọc theo trục $Ox$ với tần số $f = 20\\text{ Hz}$ và tốc độ truyền sóng $v = 1,2\\text{ m/s}$. Xét các phát biểu sau:",
        statements: [
          { text: "a) Chu kì của sóng là $0,05\\text{ s}$.", answer: true, explain: "Đúng. $T = 1/f = 1/20 = 0,05\\text{ s}$." },
          { text: "b) Bước sóng của sóng cơ này là $6\\text{ cm}$.", answer: true, explain: "Đúng. $\\lambda = v/f = 1,2/20 = 0,06\\text{ m} = 6\\text{ cm}$." },
          { text: "c) Hai điểm gần nhau nhất trên phương truyền sóng dao động ngược pha cách nhau $6\\text{ cm}$.", answer: false, explain: "Sai. Khoảng cách gần nhất giữa hai điểm ngược pha là $\\lambda/2 = 3\\text{ cm}$." },
          { text: "d) Khi sóng truyền từ không khí vào nước, tần số sóng không đổi nhưng tốc độ truyền sóng tăng.", answer: true, explain: "Đúng. Tần số phụ thuộc vào nguồn, còn tốc độ sóng cơ trong chất lỏng lớn hơn chất khí." }
        ]
      }
    ],

    short: [
      {
        id: "sh-1",
        subject: "chem",
        topic: "Liên kết Hydrogen",
        stem: "Cho các chất: $\\text{HF}, \\text{CH}_4, \\text{NH}_3, \\text{H}_2\\text{O}, \\text{H}_2\\text{S}, \\text{C}_2\\text{H}_5\\text{OH}$. Ở trạng thái lỏng, có bao nhiêu chất tạo được liên kết hydrogen giữa các phân tử?",
        answer: "4",
        explanation: "Gồm 4 chất: $\\text{HF}, \\text{NH}_3, \\text{H}_2\\text{O}, \\text{C}_2\\text{H}_5\\text{OH}$ (có nguyên tử $\\text{H}$ liên kết trực tiếp với nguyên tử có độ âm điện lớn là $\\text{F}, \\text{O}, \\text{N}$)."
      },
      {
        id: "sh-2",
        subject: "chem",
        topic: "Cân bằng phản ứng oxi hóa – khử",
        stem: "Xét phản ứng: $\\text{Fe} + \\text{H}_2\\text{SO}_4(\\text{đặc}) \\xrightarrow{t^\\circ} \\text{Fe}_2(\\text{SO}_4)_3 + \\text{SO}_2 + \\text{H}_2\\text{O}$. Khi hệ số của $\\text{Fe}$ bằng $2$ thì hệ số của $\\text{H}_2\\text{SO}_4$ là $x$ và hệ số của $\\text{SO}_2$ là $y$. Viết bộ hai số $xy$ (ví dụ 42).",
        answer: "63",
        explanation: "Phương trình cân bằng: $2\\text{Fe} + 6\\text{H}_2\\text{SO}_4(\\text{đặc}) \\xrightarrow{t^\\circ} \\text{Fe}_2(\\text{SO}_4)_3 + 3\\text{SO}_2 + 6\\text{H}_2\\text{O} \\implies x = 6, y = 3 \\implies 63$."
      },
      {
        id: "sh-3",
        subject: "chem",
        topic: "Hiệu suất sản xuất H₂SO₄",
        stem: "Từ $1$ tấn quặng pyrite chứa $60\\%$ $\\text{FeS}_2$ sản xuất dung dịch $\\text{H}_2\\text{SO}_4$ $98\\%$ với hiệu suất cả quá trình là $80\\%$. Tính khối lượng dung dịch $\\text{H}_2\\text{SO}_4$ $98\\%$ thu được (đơn vị: kg, làm tròn đến hàng đơn vị).",
        answer: "800",
        explanation: "$m_{\\text{FeS}_2} = 600\\text{ kg} \\implies n_{\\text{FeS}_2} = 5\\text{ kmol}$. $n_{\\text{H}_2\\text{SO}_4} = 2 \\times 5 \\times 80\\% = 8\\text{ kmol} \\implies m_{\\text{H}_2\\text{SO}_4} = 784\\text{ kg} \\implies m_{\\text{dd }98\\%} = 784 / 0,98 = 800\\text{ kg}$."
      },
      {
        id: "sh-4",
        subject: "chem",
        topic: "Enthalpy chuẩn",
        stem: "Đốt cháy $\\text{H}_2\\text{S}$: $2\\text{H}_2\\text{S}(g) + 3\\text{O}_2(g) \\rightarrow 2\\text{SO}_2(g) + 2\\text{H}_2\\text{O}(g)$. Biết $\\Delta_f H^\\circ_{298}$ của $\\text{H}_2\\text{S}, \\text{SO}_2, \\text{H}_2\\text{O}(g)$ lần lượt là $-20,6$; $-296,8$ và $-241,8\\text{ kJ/mol}$. Tính $\\Delta_r H^\\circ_{298}$ (kJ, làm tròn đến số nguyên).",
        answer: "-1036",
        explanation: "$\\Delta_r H^\\circ_{298} = 2(-296,8) + 2(-241,8) - 2(-20,6) = -593,6 - 483,6 + 41,2 = -1036\\text{ kJ}$."
      },
      {
        id: "sh-5",
        subject: "phys",
        topic: "Năng lượng dao động",
        stem: "Con lắc lò xo có độ cứng $k = 100\\text{ N/m}$ dao động điều hòa với biên độ $A = 4\\text{ cm}$. Cơ năng của con lắc bằng bao nhiêu Jun (J)?",
        answer: "0.08",
        explanation: "$A = 0,04\\text{ m} \\implies W = \\frac{1}{2}kA^2 = 0,5 \\times 100 \\times (0,04)^2 = 0,08\\text{ J}$."
      }
    ],

    exams: [
      {
        id: "exam-chem-hk1",
        subject: "chem",
        type: "essay_sample",
        title: "Bài mẫu Tự luận: Mưa acid & Phổ hồng ngoại (IR) — Chuẩn Đề HK I",
        description: "Gồm 2 câu tự luận trọng tâm bám sát đề ôn kiểm tra học kì I Hóa học 11 (có ô tự làm, chấm điểm bằng Gemini AI và xem bài giải mẫu chi tiết).",
        essays: [
          {
            prompt: "Câu 1 (Mưa acid): Một cơn mưa acid xuất hiện tại khu công nghiệp diện tích $10\\text{ km}^2$ với lượng mưa trung bình $80\\text{ mm}$. Biết nồng độ $\\text{H}_2\\text{SO}_4$ trong nước mưa là $2\\cdot 10^{-5}\\text{ M}$.\n(a) Viết sơ đồ PTHH chuyển hóa $\\text{SO}_2 \\rightarrow \\text{SO}_3 \\rightarrow \\text{H}_2\\text{SO}_4$.\n(b) Tính thể tích nước mưa rơi xuống và khối lượng $\\text{H}_2\\text{SO}_4$ có trong lượng nước mưa đó.\n(c) Tính khối lượng $\\text{CaCO}_3$ tối đa bị ăn mòn bởi lượng acid trên.",
            sampleAnswer: "(a) $2\\text{SO}_2 + \\text{O}_2 \\xrightarrow{\\text{xt}} 2\\text{SO}_3$ ; $\\text{SO}_3 + \\text{H}_2\\text{O} \\rightarrow \\text{H}_2\\text{SO}_4$.\n(b) Diện tích $S = 10\\text{ km}^2 = 10^7\\text{ m}^2$; chiều cao nước mưa $h = 80\\text{ mm} = 0,08\\text{ m}$.\nThể tích nước mưa: $V = S \\cdot h = 10^7 \\times 0,08 = 8\\cdot 10^5\\text{ m}^3 = 8\\cdot 10^8\\text{ L}$.\nSố mol $\\text{H}_2\\text{SO}_4$: $n = C_M \\cdot V = 2\\cdot 10^{-5} \\times 8\\cdot 10^8 = 16\\,000\\text{ mol}$.\nKhối lượng $\\text{H}_2\\text{SO}_4$: $m = 16\\,000 \\times 98 = 1\\,568\\,000\\text{ g} = 1,568\\text{ tấn}$.\n(c) $\\text{CaCO}_3 + \\text{H}_2\\text{SO}_4 \\rightarrow \\text{CaSO}_4 + \\text{CO}_2\\uparrow + \\text{H}_2\\text{O}$.\n$n_{\\text{CaCO}_3} = n_{\\text{H}_2\\text{SO}_4} = 16\\,000\\text{ mol} \\implies m_{\\text{CaCO}_3} = 16\\,000 \\times 100 = 1\\,600\\,000\\text{ g} = 1,6\\text{ tấn}$."
          },
          {
            prompt: "Câu 2 (Phổ IR & Phản ứng hữu cơ): Đun nóng acetic acid $\\text{CH}_3\\text{COOH}$ (chất A) với isoamyl alcohol (chất B) có mặt $\\text{H}_2\\text{SO}_4$ đặc xúc tác thu được hỗn hợp gồm A, B và isoamyl acetate (chất C, mùi chuối chín).\n(a) Xác định nhóm chức của A, B, C.\n(b) Thí nghiệm trên thể hiện đặc điểm gì của phản ứng hữu cơ?\n(c) Nêu cách phân biệt phổ hồng ngoại (IR) của A, B và C.",
            sampleAnswer: "(a) A có nhóm chức carboxylic acid ($-\\text{COOH}$); B có nhóm chức alcohol ($-\\text{OH}$); C có nhóm chức ester ($-\\text{COO}-$).\n(b) Thể hiện đặc điểm: Phản ứng hữu cơ thường xảy ra chậm và không hoàn toàn (thuận nghịch), nên sau vài giờ vẫn còn cả chất phản ứng và sản phẩm.\n(c) Phân biệt phổ IR:\n- Phổ của B (alcohol): có peak $\\text{O–H}$ mạnh, tù ở $3650 - 3200\\text{ cm}^{-1}$, KHÔNG có peak $\\text{C=O}$ ở $1780 - 1650\\text{ cm}^{-1}$.\n- Phổ của A (carboxylic acid): có cả peak $\\text{O–H}$ rất rộng ở $3300 - 2500\\text{ cm}^{-1}$ VÀ peak $\\text{C=O}$ mạnh, nhọn ở $1760 - 1690\\text{ cm}^{-1}$.\n- Phổ của C (ester): KHÔNG có peak $\\text{O–H}$ ở vùng $3650 - 2500\\text{ cm}^{-1}$, chỉ có peak $\\text{C=O}$ mạnh, nhọn ở $1750 - 1715\\text{ cm}^{-1}$."
          }
        ]
      }
    ]
  },

  OFFICIAL_SGK_PORTALS: [
    { name: "Hành trang số (NXB Giáo dục VN)", url: "https://hanhtrangso.nxbgd.vn" },
    { name: "Tập huấn NXB Giáo dục (GDPT 2018)", url: "https://taphuan.nxbgd.vn" },
    { name: "Học 10 (SGK Cánh Diều)", url: "https://hoc10.vn" },
    { name: "VietJack (Lý thuyết & Bài tập 11)", url: "https://www.vietjack.com" },
    { name: "Hocmai (Chuyên đề & Đề thi 11)", url: "https://hocmai.vn" }
  ],

  AUTO_SYNC_VERSION: "2026.12.classic.v1",

  SGK_CURRICULUM_UPDATES: [
    {
      id: "kb-sgk-chem-1",
      subject: "chem",
      chapter: "Chương 1 · Cân bằng hóa học (SGK GDPT 2018)",
      title: "Cân bằng hóa học, Sự điện li & pH dung dịch",
      status: "review",
      summary: "Phản ứng thuận nghịch đạt cân bằng khi $v_{\\text{thuận}} = v_{\\text{nghịch}}$. Theo nguyên lý Le Chatelier, hệ chuyển dịch theo chiều chống lại tác động từ bên ngoài (nồng độ, áp suất, nhiệt độ). Thang pH đo độ acid–base với $\\text{pH} = -\\lg[\\text{H}^+]$.",
      formulas: [
        "Hằng số cân bằng: $K_C = \\frac{[C]^c[D]^d}{[A]^a[B]^b}$ (chỉ phụ thuộc nhiệt độ $T$, không phụ thuộc nồng độ hay áp suất)",
        "$\\text{pH} = -\\lg[\\text{H}^+]$ ; $\\text{pOH} = -\\lg[\\text{OH}^-]$ ; ở $25^\\circ\\text{C}$: $\\text{pH} + \\text{pOH} = 14$",
        "Acid–base theo Brønsted–Lowry: Acid là chất cho $\\text{H}^+$, Base là chất nhận $\\text{H}^+$"
      ],
      traps: [
        "Chất xúc tác làm tăng đồng thời tốc độ thuận và nghịch nên KHÔNG làm chuyển dịch cân bằng.",
        "Thay đổi áp suất chỉ làm chuyển dịch cân bằng khi hệ có chất khí và $\\Delta n_{\\text{khí}} \\neq 0$.",
        "Trong biểu thức $K_C$ không đưa nồng độ chất rắn nguyên chất vào."
      ],
      example: "Dung dịch $\\text{H}_2\\text{SO}_4$ $0,005\\text{ M}$ điện li hoàn toàn: $[\\text{H}^+] = 2 \\times 0,005 = 0,01\\text{ M} = 10^{-2}\\text{ M} \\implies \\text{pH} = 2$."
    },
    {
      id: "kb-sgk-chem-4",
      subject: "chem",
      chapter: "Chương 4 · Hydrocarbon (SGK GDPT 2018)",
      title: "Alkane, Alkene, Alkyne & Arene trọng tâm",
      status: "review",
      summary: "Alkane ($\\text{C}_n\\text{H}_{2n+2}$) no, tham gia phản ứng thế halogen và cracking; Alkene ($\\text{C}_n\\text{H}_{2n}$) và Alkyne ($\\text{C}_n\\text{H}_{2n-2}$) không no, dễ tham gia phản ứng cộng ($\\text{Br}_2$, $\\text{H}_2$, $\\text{HX}$ theo quy tắc Markovnikov), trùng hợp và làm mất màu dung dịch $\\text{KMnO}_4$.",
      formulas: [
        "Cộng $\\text{HX}$ (Markovnikov): $\\text{H}$ ưu tiên cộng vào $\\text{C}$ bậc thấp hơn (nhiều $\\text{H}$ hơn), $\\text{X}$ vào $\\text{C}$ bậc cao hơn",
        "Alk-1-yne ($\\text{RC}\\equiv\\text{CH}$) phản ứng $\\text{AgNO}_3/\\text{NH}_3$ tạo kết tủa vàng nhạt $\\text{RC}\\equiv\\text{CAg}\\downarrow$",
        "Đốt cháy alkane: $n_{\\text{alkane}} = n_{\\text{H}_2\\text{O}} - n_{\\text{CO}_2}$ ($n_{\\text{H}_2\\text{O}} > n_{\\text{CO}_2}$)"
      ],
      traps: [
        "Chỉ các alkyne có liên kết ba đầu mạch ($\\text{alk-1-yne}$) mới tạo kết tủa với $\\text{AgNO}_3/\\text{NH}_3$; but-2-yne không phản ứng.",
        "Benzene không làm mất màu dung dịch $\\text{Br}_2$ hay $\\text{KMnO}_4$ ở điều kiện thường; toluene làm mất màu $\\text{KMnO}_4$ khi đun nóng."
      ],
      example: "Cho $3,7185\\text{ L}$ (đkc) hỗn hợp $\\text{C}_2\\text{H}_4$ và $\\text{C}_2\\text{H}_2$ qua $\\text{AgNO}_3/\\text{NH}_3$ dư thu được $12\\text{ g}$ kết tủa vàng $\\text{Ag}_2\\text{C}_2$ ($M = 240$) $\\implies n_{\\text{C}_2\\text{H}_2} = 0,05\\text{ mol}$."
    },
    {
      id: "kb-sgk-phys-2",
      subject: "phys",
      chapter: "Chương 2 · Sóng (SGK GDPT 2018)",
      title: "Sóng cơ, Giao thoa sóng & Sóng dừng",
      status: "review",
      summary: "Sóng cơ là dao động lan truyền trong môi trường vật chất (không truyền trong chân không). Giao thoa hai nguồn kết hợp tạo các vân cực đại và cực tiểu xen kẽ; sóng dừng hình thành do giao thoa sóng tới và sóng phản xạ với các nút và bụng cố định.",
      formulas: [
        "Bước sóng: $\\lambda = v \\cdot T = \\frac{v}{f}$",
        "Giao thoa 2 nguồn cùng pha: Cực đại $d_2 - d_1 = k\\lambda$; Cực tiểu $d_2 - d_1 = (k + 0,5)\\lambda$",
        "Sóng dừng 2 đầu cố định: $l = k\\frac{\\lambda}{2}$ (số bụng $= k$, số nút $= k + 1$); 1 đầu cố định 1 đầu tự do: $l = (2k + 1)\\frac{\\lambda}{4}$"
      ],
      traps: [
        "Khoảng cách giữa 2 nút liên tiếp (hoặc 2 bụng liên tiếp) trên sóng dừng là $\\frac{\\lambda}{2}$, KHÔNG phải $\\lambda$.",
        "Khoảng cách giữa 2 vân cực đại liên tiếp trên đoạn nối hai nguồn giao thoa là $\\frac{\\lambda}{2}$."
      ],
      example: "Hai nguồn cùng pha cách nhau $10\\text{ cm}$, bước sóng $\\lambda = 2\\text{ cm}$. Số điểm cực đại trên đoạn nối hai nguồn thỏa mãn $-10 < 2k < 10 \\implies k \\in \\{-4, \\dots, 4\\}$ (9 cực đại)."
    },
    {
      id: "kb-sgk-phys-3",
      subject: "phys",
      chapter: "Chương 3 · Điện trường (SGK GDPT 2018)",
      title: "Định luật Coulomb, Cường độ điện trường & Tụ điện",
      status: "review",
      summary: "Hai điện tích điểm tương tác theo định luật Coulomb; xung quanh điện tích có điện trường đặc trưng bởi vectơ cường độ điện trường $\\vec{E}$. Tụ điện tích trữ năng lượng điện trường với điện dung $C$ tỉ lệ thuận với điện tích $Q$ và nghịch với hiệu điện thế $U$.",
      formulas: [
        "Lực Coulomb: $F = k\\frac{|q_1 q_2|}{\\varepsilon r^2}$ ($k = 9\\cdot 10^9\\text{ N}\\cdot\\text{m}^2/\\text{C}^2$)",
        "Cường độ điện trường: $E = \\frac{F}{|q|} = k\\frac{|Q|}{\\varepsilon r^2}$; điện trường đều: $U = E \\cdot d$",
        "Tụ điện: $Q = C \\cdot U$; năng lượng tụ điện: $W = \\frac{1}{2}CU^2 = \\frac{1}{2}QU = \\frac{Q^2}{2C}$"
      ],
      traps: [
        "Trong công thức $U = E \\cdot d$, $d$ là hình chiếu đường đi lên phương đường sức (có thể âm hoặc dương), không phải độ dài đoạn đường cong.",
        "Đơn vị chuẩn của $r$ là mét ($\\text{m}$), của $C$ là Farad ($1\\ \\mu\\text{F} = 10^{-6}\\text{ F}$)."
      ],
      example: "Tụ điện $C = 10\\ \\mu\\text{F}$ tích điện dưới hiệu điện thế $U = 100\\text{ V}$ có năng lượng $W = \\frac{1}{2} \\cdot 10^{-5} \\cdot 100^2 = 0,05\\text{ J}$."
    },
    {
      id: "kb-sgk-bio-2",
      subject: "bio",
      chapter: "Chương 1 · Trao đổi chất ở thực vật (SGK GDPT 2018)",
      title: "Trao đổi nước, Khoáng & Dinh dưỡng Nitrogen ở thực vật",
      status: "review",
      summary: "Nước và ion khoáng được rễ hấp thụ chủ yếu qua tế bào lông hút (theo cơ chế thụ động hoặc chủ động), vận chuyển một chiều lên lá qua mạch gỗ (xylem). Thoát hơi nước qua khí khổng là động lực đầu trên giúp hút nước và hạ nhiệt độ lá.",
      formulas: [
        "Con đường hấp thụ ở rễ: Con đường gian bào (nhanh, qua đai Caspary kiểm soát) và con đường tế bào chất",
        "Động lực dòng mạch gỗ: Lực đẩy (áp suất rễ) + Lực liên kết giữa các phân tử nước + Lực kéo (thoát hơi nước ở lá)",
        "Thực vật hấp thụ nitrogen dưới 2 dạng khoáng: $\\text{NH}_4^+$ và $\\text{NO}_3^-$"
      ],
      traps: [
        "Mạch gỗ (xylem) gồm các tế bào chết, vận chuyển nước & khoáng từ rễ lên lá; mạch rây (phloem) gồm các tế bào sống, vận chuyển chất hữu cơ từ lá xuống.",
        "Bón quá nhiều phân làm nồng độ dịch đất cao hơn dịch bào lông hút sẽ gây hiện tượng cây bị héo (mất nước sinh lý)."
      ],
      example: "Khi thiếu nitrogen ($\\text{N}$), lá già có biểu hiện vàng trước vì $\\text{N}$ là nguyên tố linh động, được huy động từ lá già lên lá non."
    },
    {
      id: "kb-sgk-bio-3",
      subject: "bio",
      chapter: "Chương 1 · Trao đổi chất ở động vật (SGK GDPT 2018)",
      title: "Hệ tuần hoàn, Huyết áp & Miễn dịch ở người và động vật",
      status: "review",
      summary: "Động vật có hệ tuần hoàn hở (chân khớp, đa số thân mềm) hoặc kín (giun đốt, mực, động vật có xương sống). Tim co bóp nhịp nhàng nhờ hệ dẫn truyền tim tự động; cơ thể bảo vệ nội môi qua miễn dịch không đặc hiệu và miễn dịch đặc hiệu (tế bào B, tế bào T).",
      formulas: [
        "Chu kì tim người ($0,8\\text{ s}$): Pha co tâm nhĩ ($0,1\\text{ s}$) $\\rightarrow$ Pha co tâm thất ($0,3\\text{ s}$) $\\rightarrow$ Pha dãn chung ($0,4\\text{ s}$)",
        "Huyết áp giảm dần từ động mạch $\\rightarrow$ mao mạch $\\rightarrow$ tĩnh mạch",
        "Vận tốc máu chậm nhất ở mao mạch (tạo điều kiện trao đổi chất hiệu quả)"
      ],
      traps: [
        "Không nhầm lẫn: Tốc độ máu nhỏ nhất ở mao mạch (do tổng tiết diện lớn nhất), còn huyết áp nhỏ nhất ở tĩnh mạch.",
        "Tiêm vaccine là tạo miễn dịch chủ động nhân tạo giúp cơ thể sinh tế bào nhớ."
      ],
      example: "Nếu nhịp tim một người là $75\\text{ lần/phút}$, thời gian một chu kì tim là $\\frac{60}{75} = 0,8\\text{ s}$."
    }
  ],

  CLASSIC_PROBLEMS_PACK: {
    mcq: [
      {
        id: "mcq-classic-chem-1",
        subject: "chem",
        topic: "Kinh điển · Tính pH dung dịch",
        stem: "Trộn $100\\text{ mL}$ dung dịch $\\text{HCl}$ $0,3\\text{ M}$ với $100\\text{ mL}$ dung dịch $\\text{NaOH}$ $0,1\\text{ M}$ thu được $200\\text{ mL}$ dung dịch $X$. Giá trị $\\text{pH}$ của dung dịch $X$ ở $25^\\circ\\text{C}$ là:",
        options: ["1", "2", "12", "13"],
        answer: 0,
        explanation: "$n_{\\text{H}^+} = 0,03\\text{ mol}$; $n_{\\text{OH}^-} = 0,01\\text{ mol} \\implies$ dư $n_{\\text{H}^+} = 0,02\\text{ mol}$ trong $0,2\\text{ L}$. $[\\text{H}^+] = \\frac{0,02}{0,2} = 0,1\\text{ M} \\implies \\text{pH} = 1$."
      },
      {
        id: "mcq-classic-phys-1",
        subject: "phys",
        topic: "Kinh điển · Thời gian dao động",
        stem: "Một vật dao động điều hòa với chu kì $T = 1,2\\text{ s}$. Thời gian ngắn nhất để vật đi từ vị trí cân bằng ($x = 0$) đến vị trí có li độ $x = \\frac{A}{2}$ là:",
        options: ["0,2 s", "0,1 s", "0,3 s", "0,15 s"],
        answer: 1,
        explanation: "Trên vòng tròn lượng giác, từ $x = 0$ đến $x = \\frac{A}{2}$ quét góc $\\Delta\\varphi = \\frac{\\pi}{6} \\implies \\Delta t = \\frac{T}{12} = \\frac{1,2}{12} = 0,1\\text{ s}$."
      },
      {
        id: "mcq-classic-bio-1",
        subject: "bio",
        topic: "Kinh điển · Huyết áp & Vận tốc máu",
        stem: "Trong hệ mạch máu của người bình thường, vận tốc máu nhỏ nhất ở vị trí nào và vì sao?",
        options: [
          "Động mạch chủ, vì thành mạch dày và đàn hồi",
          "Tĩnh mạch chủ, vì huyết áp giảm về gần bằng 0",
          "Mao mạch, vì tổng tiết diện của hệ mao mạch là lớn nhất",
          "Tiểu động mạch, vì có lớp cơ trơn điều hòa lưu lượng"
        ],
        answer: 2,
        explanation: "Lưu lượng máu qua mọi đoạn mạch là như nhau nên vận tốc tỉ lệ nghịch với tổng tiết diện. Mao mạch có tổng tiết diện lớn nhất nên máu chảy chậm nhất, thuận lợi cho trao đổi chất."
      }
    ],
    short: [
      {
        id: "sh-classic-chem-1",
        subject: "chem",
        topic: "Kinh điển · Bảo toàn electron (Cu + HNO₃)",
        stem: "Cho $9,6\\text{ g}$ $\\text{Cu}$ tác dụng hoàn toàn với dung dịch $\\text{HNO}_3$ loãng dư thu được $V\\text{ lít}$ khí $\\text{NO}$ (đkc, $24,79\\text{ L/mol}$, sản phẩm khử duy nhất). Tính $V$ (làm tròn đến hàng phần trăm).",
        answer: "2.48",
        explanation: "$n_{\\text{Cu}} = \\frac{9,6}{64} = 0,15\\text{ mol}$. Bảo toàn e: $2n_{\\text{Cu}} = 3n_{\\text{NO}} \\implies n_{\\text{NO}} = 0,1\\text{ mol} \\implies V = 0,1 \\times 24,79 = 2,479 \\approx 2,48\\text{ L}$."
      },
      {
        id: "sh-classic-chem-2",
        subject: "chem",
        topic: "Kinh điển · Hiệu suất tổng hợp NH₃",
        stem: "Nung hỗn hợp gồm $2\\text{ mol}$ $\\text{N}_2$ và $3\\text{ mol}$ $\\text{H}_2$ trong bình kín có xúc tác thích hợp, sau phản ứng thu được $4,2\\text{ mol}$ hỗn hợp khí. Hiệu suất phản ứng tổng hợp $\\text{NH}_3$ bằng bao nhiêu phần trăm?",
        answer: "40",
        explanation: "$\\text{N}_2 + 3\\text{H}_2 \\rightleftharpoons 2\\text{NH}_3$. Số mol khí giảm $= 5 - 4,2 = 0,8\\text{ mol} = 2n_{\\text{N}_2\\text{ pứ}} \\implies n_{\\text{H}_2\\text{ pứ}} = 1,2\\text{ mol}$. Vì $\\frac{2}{1} > \\frac{3}{3}$ nên hiệu suất tính theo $\\text{H}_2$: $H = \\frac{1,2}{3} \\times 100\\% = 40\\%$."
      },
      {
        id: "sh-classic-phys-1",
        subject: "phys",
        topic: "Kinh điển · Đếm cực đại giao thoa",
        stem: "Trên mặt nước có hai nguồn sóng kết hợp cùng pha $S_1, S_2$ cách nhau $15\\text{ cm}$, dao động với tần số $f = 20\\text{ Hz}$, tốc độ truyền sóng $v = 40\\text{ cm/s}$. Số điểm dao động với biên độ cực đại trên đoạn $S_1S_2$ là bao nhiêu?",
        answer: "15",
        explanation: "$\\lambda = \\frac{v}{f} = \\frac{40}{20} = 2\\text{ cm}$. Điều kiện cực đại trên đoạn $S_1S_2$: $-15 < 2k < 15 \\implies -7,5 < k < 7,5 \\implies k \\in \\{-7, \\dots, 7\\}$ gồm $15$ điểm."
      },
      {
        id: "sh-classic-phys-2",
        subject: "phys",
        topic: "Kinh điển · Sóng dừng hai đầu cố định",
        stem: "Một sợi dây dài $1,2\\text{ m}$ hai đầu cố định đang có sóng dừng với $4$ bụng sóng, tần số $f = 50\\text{ Hz}$. Tốc độ truyền sóng trên dây là bao nhiêu $\\text{m/s}$?",
        answer: "30",
        explanation: "$l = k\\frac{\\lambda}{2} \\implies 1,2 = 4\\cdot\\frac{\\lambda}{2} \\implies \\lambda = 0,6\\text{ m} \\implies v = \\lambda \\cdot f = 0,6 \\times 50 = 30\\text{ m/s}$."
      },
      {
        id: "sh-classic-bio-1",
        subject: "bio",
        topic: "Kinh điển · Chu kì tim",
        stem: "Một người trưởng thành có nhịp tim là $75$ nhịp/phút (mỗi chu kì gồm co nhĩ $0,1\\text{ s}$, co thất $0,3\\text{ s}$, dãn chung $0,4\\text{ s}$). Tổng thời gian tâm thất co trong $1$ phút là bao nhiêu giây?",
        answer: "22.5",
        explanation: "Trong $1$ phút tim đập $75$ chu kì, mỗi chu kì tâm thất co $0,3\\text{ s} \\implies 75 \\times 0,3 = 22,5\\text{ s}$."
      }
    ]
  }
};
