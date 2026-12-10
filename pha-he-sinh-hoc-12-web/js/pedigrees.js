/**
 * Dữ liệu các ca bệnh di truyền chuẩn SGK Sinh học 12 (Kết nối tri thức với cuộc sống)
 * và ứng dụng thực tiễn lâm sàng.
 */
window.PEDIGREE_DATA = {
  inheritanceModes: [
    { id: 'autosomal_recessive', label: 'Gene lặn trên NST thường', short: 'Lặn NST thường' },
    { id: 'autosomal_dominant', label: 'Gene trội trên NST thường', short: 'Trội NST thường' },
    { id: 'x_recessive', label: 'Gene lặn liên kết NST X', short: 'Lặn liên kết X' },
    { id: 'x_dominant', label: 'Gene trội liên kết NST X', short: 'Trội liên kết X' },
    { id: 'y_linked', label: 'Gene trên NST Y (di truyền thẳng)', short: 'Liên kết Y' },
    { id: 'mitochondrial', label: 'Di truyền ngoài nhân (ty thể)', short: 'Ngoài nhân (dòng mẹ)' }
  ],

  cases: [
    {
      id: 'albinism',
      name: 'Bệnh Bạch tạng',
      shortName: 'Bạch tạng',
      difficulty: 'Cơ bản',
      badgeColor: 'green',
      mode: 'autosomal_recessive',
      alleles: { dom: 'A', rec: 'a' },
      context: 'Gia đình khảo sát bệnh bạch tạng (thiếu sắc tố melanin ở da, tóc, mắt). Không phát sinh đột biến mới.',
      clueNodes: ['I.1', 'I.2', 'II.2'],
      modeHint: 'Quan sát cặp vợ chồng I.1 × I.2 đều bình thường nhưng sinh ra con gái II.2 bị bệnh!',
      modeExplanation: 'Bố mẹ I.1 và I.2 bình thường sinh con II.2 bị bệnh → bệnh do gene lặn. Vì con gái II.2 (aa) bị bệnh mà bố I.1 bình thường nên gene không thể nằm trên X (nếu lặn trên X thì con gái bị bệnh phải nhận Xᵃ từ bố, suy ra bố phải bị bệnh). Vậy bệnh do gene lặn trên NST thường.',
      walkthrough: [
        'Cặp I.1 × I.2 đều bình thường, sinh con gái II.2 bị bệnh → Gene gây bệnh là allele lặn (a) nằm trên NST thường.',
        'Các cá thể bị bệnh (II.2, III.1, III.4) có kiểu gene đồng hợp lặn: aa.',
        'I.1, I.2, II.1, II.4, II.5 đều bình thường nhưng sinh con bị bệnh (aa) → Đều mang allele lặn, kiểu gene: Aa.',
        'III.2 bình thường có mẹ II.2 bị bệnh (aa) nên chắc chắn nhận 1 allele a từ mẹ → Kiểu gene: Aa.',
        'II.3 (bố mẹ Aa × Aa) và III.3 (bố mẹ Aa × Aa) đều bình thường và chưa có thông tin đời con → Có thể là AA (xác suất 1/3) hoặc Aa (xác suất 2/3).'
      ],
      genotypeOptions: ['AA', 'Aa', 'aa', 'AA hoặc Aa'],
      individuals: [
        { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 240, y: 70, correct: 'Aa', carrier: true, hint: 'Bình thường nhưng có con II.2 bị bệnh (aa).' },
        { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 350, y: 70, correct: 'Aa', carrier: true, hint: 'Bình thường nhưng có con II.2 bị bệnh (aa).' },

        { id: 'II.1', gen: 2, sex: 'M', affected: false, x: 110, y: 195, correct: 'Aa', carrier: true, hint: 'Kết hôn với II.2 (aa) và sinh con III.1 bị bệnh (aa).' },
        { id: 'II.2', gen: 2, sex: 'F', affected: true, x: 220, y: 195, correct: 'aa', carrier: false, hint: 'Biểu hiện bệnh lặn nên có kiểu gene đồng hợp lặn.' },
        { id: 'II.3', gen: 2, sex: 'M', affected: false, x: 330, y: 195, correct: 'AA hoặc Aa', carrier: false, hint: 'Sinh ra từ cặp Aa × Aa và chưa sinh con → chưa xác định chắc chắn giữa AA và Aa.' },
        { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 450, y: 195, correct: 'Aa', carrier: true, hint: 'Bình thường nhưng sinh con III.4 bị bệnh (aa).' },
        { id: 'II.5', gen: 2, sex: 'M', affected: false, x: 560, y: 195, correct: 'Aa', carrier: true, hint: 'Bình thường nhưng sinh con III.4 bị bệnh (aa).' },

        { id: 'III.1', gen: 3, sex: 'M', affected: true, x: 115, y: 325, correct: 'aa', carrier: false, hint: 'Biểu hiện bệnh bạch tạng → đồng hợp lặn.' },
        { id: 'III.2', gen: 3, sex: 'F', affected: false, x: 215, y: 325, correct: 'Aa', carrier: true, hint: 'Mẹ II.2 bị bệnh (aa) luôn truyền allele a cho con; III.2 bình thường nên mang A từ bố.' },
        { id: 'III.3', gen: 3, sex: 'M', affected: false, x: 455, y: 325, correct: 'AA hoặc Aa', carrier: false, hint: 'Bố mẹ II.4 (Aa) × II.5 (Aa), chưa có đời con để xác định chắc chắn.' },
        { id: 'III.4', gen: 3, sex: 'F', affected: true, x: 555, y: 325, correct: 'aa', carrier: false, hint: 'Biểu hiện bệnh bạch tạng → đồng hợp lặn.' }
      ],
      marriages: [
        { p1: 'I.1', p2: 'I.2', children: ['II.2', 'II.3', 'II.4'], sibY: 132 },
        { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 },
        { p1: 'II.4', p2: 'II.5', children: ['III.3', 'III.4'], sibY: 260 }
      ],
      expectedChild: { p1: 'II.4', p2: 'II.5', fatherGeno: 'Aa', motherGeno: 'Aa', sibY: 260, x: 660, y: 325 },
      couplePresets: [
        { label: 'Cặp I.1 × I.2 (Aa × Aa)', father: 'Aa', mother: 'Aa' },
        { label: 'Cặp II.1 × II.2 (Aa × aa)', father: 'Aa', mother: 'aa' },
        { label: 'Cặp II.4 × II.5 (Aa × Aa)', father: 'Aa', mother: 'Aa' }
      ],
      quizzes: [
        {
          type: 'mcq',
          question: 'Nếu người III.2 kết hôn với một người có kiểu gene giống III.3 (không bị bệnh, bố mẹ đều dị hợp Aa), xác suất cặp vợ chồng này sinh con đầu lòng bị bệnh bạch tạng là bao nhiêu?',
          options: ['1/4', '1/6', '1/8', '1/12'],
          answer: 1,
          explanation: 'III.2 chắc chắn có kiểu gene Aa. III.3 có tỉ lệ 1/3 AA : 2/3 Aa. Xác suất sinh con aa = 1 × (2/3) × (1/4) = 1/6.'
        },
        {
          type: 'mcq',
          question: 'Cặp vợ chồng II.4 × II.5 dự định sinh thêm người con thứ ba. Xác suất đứa con thứ ba này là CON TRAI bình thường là bao nhiêu?',
          options: ['3/8', '3/4', '1/4', '1/8'],
          answer: 0,
          explanation: 'II.4 (Aa) × II.5 (Aa) cho tỉ lệ con bình thường là 3/4. Nhân với xác suất sinh con trai 1/2 → 3/4 × 1/2 = 3/8.'
        },
        {
          type: 'mcq',
          question: 'Nguyên nhân phân tử trực tiếp gây ra bệnh bạch tạng ở người là gì?',
          options: [
            'Đột biến làm tăng quá mức tổng hợp sắc tố melanin dưới da',
            'Đột biến gene TYR làm mất hoạt tính enzyme tyrosinase không tổng hợp được melanin',
            'Thiếu hụt yếu tố đông máu VIII trên NST giới tính X',
            'Đột biến lặp bộ ba CAG gây thoái hóa tế bào thần kinh'
          ],
          answer: 1,
          explanation: 'Đột biến gene TYR (NST 11) làm thiếu hụt enzyme tyrosinase, cản trở quá trình tổng hợp sắc tố melanin.'
        },
        {
          type: 'tf',
          question: 'Đánh giá các nhận định sau về phả hệ bệnh bạch tạng (Đúng / Sai):',
          statements: [
            { text: 'a) Có thể xác định chính xác kiểu gene của tối thiểu 9 người trong phả hệ.', answer: true, explain: 'Đúng. Chỉ có II.3 và III.3 chưa xác định được (2/11 người), còn lại 9 người xác định chính xác.' },
            { text: 'b) Cặp vợ chồng II.1 × II.2 có xác suất sinh con bình thường là 50%.', answer: true, explain: 'Đúng. Phép lai Aa × aa cho 1/2 Aa (bình thường) : 1/2 aa (bị bệnh).' },
            { text: 'c) Bệnh bạch tạng chỉ biểu hiện ở giới nữ nhiều hơn giới nam.', answer: false, explain: 'Sai. Gene nằm trên NST thường nên tỉ lệ mắc bệnh ở nam và nữ là như nhau.' },
            { text: 'd) Hôn nhân cận huyết làm tăng nguy cơ gặp nhau của các allele lặn a tạo kiểu gene aa.', answer: true, explain: 'Đúng. Đây là lý do Luật Hôn nhân và Gia đình nghiêm cấm kết hôn cận huyết.' }
          ]
        },
        {
          type: 'tf',
          question: 'Phân tích sâu hơn về kiểu gene và xác suất trong phả hệ bệnh bạch tạng:',
          statements: [
            { text: 'a) Trong phả hệ có đúng 6 người chắc chắn mang kiểu gene dị hợp Aa.', answer: true, explain: 'Đúng: I.1, I.2, II.1, II.4, II.5 và III.2 (6 người).' },
            { text: 'b) Nếu II.3 kết hôn với người có kiểu gene giống III.2 (Aa), xác suất họ sinh con bị bệnh là 1/6.', answer: true, explain: 'Đúng. (2/3) × (1/4) = 1/6.' },
            { text: 'c) Người II.3 chắc chắn không mang allele gây bệnh vì có kiểu hình bình thường.', answer: false, explain: 'Sai. II.3 có xác suất mang kiểu gene dị hợp Aa lên tới 2/3.' },
            { text: 'd) Xác suất cặp II.1 × II.2 sinh được một người con trai bình thường là 1/4.', answer: true, explain: 'Đúng. Aa × aa cho 1/2 con bình thường × 1/2 con trai = 1/4.' }
          ]
        }
      ],
      medicalInfo: {
        mechanism: 'Đột biến gene TYR trên NST số 11 làm mất hoạt tính enzyme tyrosinase, khiến cơ thể không tổng hợp được sắc tố melanin ở da, tóc và mống mắt.',
        vietnamContext: 'Tần số người mang gene dị hợp khoảng 1/70. Người bệnh nhạy cảm mạnh với tia UV, dễ bị tổn thương võng mạc và suy giảm thị lực.',
        counseling: 'Xét nghiệm gene trước hôn nhân cho các cặp đôi có tiền sử gia đình hoặc tránh kết hôn cận huyết giúp giảm đáng kể tỉ lệ trẻ sinh ra mắc bệnh.'
      }
    },

    {
      id: 'thalassemia',
      name: 'Tan máu bẩm sinh (Thalassemia)',
      shortName: 'Thalassemia',
      difficulty: 'Vận dụng',
      badgeColor: 'amber',
      mode: 'autosomal_recessive',
      alleles: { dom: 'A', rec: 'a' },
      context: 'Hai người bình thường II.2 và II.3 (đến từ 2 gia đình khác nhau đều có anh/chị em ruột mắc bệnh Thalassemia nặng) kết hôn và đến phòng khám tư vấn di truyền trước khi sinh con.',
      clueNodes: ['I.1', 'I.2', 'II.1', 'I.3', 'I.4', 'II.4'],
      modeHint: 'Cả hai gia đình ở thế hệ I đều có bố mẹ bình thường sinh con bị bệnh (kể cả con gái II.4).',
      modeExplanation: 'Ở gia đình bên phải, bố mẹ I.3 × I.4 bình thường sinh con gái II.4 bị bệnh → Bệnh do gene lặn trên NST thường quy định.',
      walkthrough: [
        'I.3 × I.4 bình thường sinh con gái II.4 bị bệnh → Bệnh do gene lặn trên NST thường (a).',
        'II.1 (nam) và II.4 (nữ) đều bị bệnh nên có kiểu gene đồng hợp lặn: aa.',
        'Cả bốn người thế hệ I (I.1, I.2, I.3, I.4) bình thường nhưng đều sinh con aa → Đều có kiểu gene dị hợp Aa.',
        'II.2 và II.3 đều bình thường, sinh ra từ bố mẹ Aa × Aa → Mỗi người đều có xác suất 1/3 AA : 2/3 Aa (viết là AA hoặc Aa).',
        'Xác suất II.2 × II.3 sinh con đầu lòng bị bệnh (aa) = (2/3) × (2/3) × (1/4) = 1/9.'
      ],
      genotypeOptions: ['AA', 'Aa', 'aa', 'AA hoặc Aa'],
      individuals: [
        { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 115, y: 70, correct: 'Aa', carrier: true, hint: 'Bình thường, có con II.1 bị bệnh (aa).' },
        { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 225, y: 70, correct: 'Aa', carrier: true, hint: 'Bình thường, có con II.1 bị bệnh (aa).' },
        { id: 'I.3', gen: 1, sex: 'M', affected: false, x: 525, y: 70, correct: 'Aa', carrier: true, hint: 'Bình thường, có con gái II.4 bị bệnh (aa).' },
        { id: 'I.4', gen: 1, sex: 'F', affected: false, x: 635, y: 70, correct: 'Aa', carrier: true, hint: 'Bình thường, có con gái II.4 bị bệnh (aa).' },

        { id: 'II.1', gen: 2, sex: 'M', affected: true, x: 105, y: 205, correct: 'aa', carrier: false, hint: 'Mắc bệnh Thalassemia thể nặng → aa.' },
        { id: 'II.2', gen: 2, sex: 'F', affected: false, x: 245, y: 205, correct: 'AA hoặc Aa', carrier: false, hint: 'Bình thường, bố mẹ Aa × Aa. Xác suất mang gene bệnh Aa là 2/3.' },
        { id: 'II.3', gen: 2, sex: 'M', affected: false, x: 505, y: 205, correct: 'AA hoặc Aa', carrier: false, hint: 'Bình thường, bố mẹ Aa × Aa. Xác suất mang gene bệnh Aa là 2/3.' },
        { id: 'II.4', gen: 2, sex: 'F', affected: true, x: 645, y: 205, correct: 'aa', carrier: false, hint: 'Mắc bệnh Thalassemia thể nặng → aa.' }
      ],
      marriages: [
        { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2'], sibY: 138 },
        { p1: 'I.3', p2: 'I.4', children: ['II.3', 'II.4'], sibY: 138 },
        { p1: 'II.2', p2: 'II.3', children: [], sibY: 270 }
      ],
      expectedChild: { p1: 'II.2', p2: 'II.3', fatherGeno: '1/3 AA : 2/3 Aa', motherGeno: '1/3 AA : 2/3 Aa', sibY: 205, x: 375, y: 295, isCenteredBelow: true },
      couplePresets: [
        { label: 'Cặp II.2 × II.3 (1/3 AA : 2/3 Aa × 1/3 AA : 2/3 Aa)', father: '1/3 AA : 2/3 Aa', mother: '1/3 AA : 2/3 Aa' },
        { label: 'Cặp I.1 × I.2 (Aa × Aa)', father: 'Aa', mother: 'Aa' }
      ],
      quizzes: [
        {
          type: 'mcq',
          question: 'Xác suất cặp vợ chồng II.2 × II.3 sinh được một người con gái KHÔNG bị bệnh Thalassemia là bao nhiêu?',
          options: ['4/9', '8/9', '1/9', '1/18'],
          answer: 0,
          explanation: 'Xác suất sinh con bị bệnh (aa) = (2/3)×(2/3)×(1/4) = 1/9. Vậy xác suất sinh con bình thường = 1 - 1/9 = 8/9. Xác suất là con gái bình thường = (1/2) × (8/9) = 4/9.'
        },
        {
          type: 'mcq',
          question: 'Xác suất cặp vợ chồng II.2 × II.3 sinh con đầu lòng là một người CON TRAI bị bệnh Thalassemia là bao nhiêu?',
          options: ['1/9', '1/18', '2/9', '1/8'],
          answer: 1,
          explanation: 'Xác suất sinh con bị bệnh aa là 1/9; nhân thêm xác suất giới tính nam (1/2) → (1/9) × (1/2) = 1/18.'
        },
        {
          type: 'mcq',
          question: 'Tại sao sàng lọc tiền hôn nhân (tổng phân tích máu, điện di huyết sắc tố) có ý nghĩa rất lớn trong phòng chống Thalassemia ở Việt Nam?',
          options: [
            'Vì bệnh chỉ di truyền theo dòng mẹ nên dễ chữa trị bằng thuốc uống',
            'Vì tỉ lệ người lành mang gene bệnh trong cộng đồng cao (~13%), hai người mang gene kết hôn có 25% nguy cơ sinh con thể nặng mỗi lần sinh',
            'Vì bệnh do virus lây truyền qua đường máu có thể tiêm vắc-xin phòng ngừa',
            'Vì tất cả người mang gene dị hợp đều biểu hiện triệu chứng nặng ngay từ khi sinh ra'
          ],
          answer: 1,
          explanation: 'Người lành mang gene dị hợp thường không có triệu chứng nặng nên chỉ phát hiện qua xét nghiệm sàng lọc tiền hôn nhân.'
        },
        {
          type: 'tf',
          question: 'Với vai trò bác sĩ tư vấn di truyền cho cặp II.2 × II.3, hãy đánh giá các kết luận sau:',
          statements: [
            { text: 'a) Cả II.2 và II.3 đều có khả năng mang allele gây bệnh là 50%.', answer: false, explain: 'Sai. Vì cả hai đều có kiểu hình bình thường nên loại trừ tổ hợp aa (1/4), xác suất mang gene Aa là 2/3 (~66,7%).' },
            { text: 'b) Nên chỉ định xét nghiệm DNA cho II.2 và II.3 để xác định chính xác xem có mang allele a hay không.', answer: true, explain: 'Đúng. Nếu cả hai đều Aa thì mỗi lần mang thai có 25% nguy cơ sinh con bị bệnh; nếu ít nhất một người là AA thì con 100% không mắc bệnh.' },
            { text: 'c) Xác suất cả II.2 và II.3 đều mang kiểu gene dị hợp Aa là 4/9.', answer: true, explain: 'Đúng. (2/3) × (2/3) = 4/9.' },
            { text: 'd) Nếu xét nghiệm cho thấy II.2 là AA còn II.3 là Aa, xác suất con sinh ra mắc bệnh thể nặng là 0%.', answer: true, explain: 'Đúng. Phép lai AA × Aa chỉ tạo 1/2 AA và 1/2 Aa, không thể tạo kiểu gene aa.' }
          ]
        },
        {
          type: 'tf',
          question: 'Đánh giá thêm các nhận định về di truyền học phả hệ Thalassemia trên:',
          statements: [
            { text: 'a) Cặp I.1 × I.2 có thể sinh thêm con gái bình thường với xác suất 3/8.', answer: true, explain: 'Đúng. Aa × Aa cho 3/4 con bình thường × 1/2 con gái = 3/8.' },
            { text: 'b) Trong số 8 cá thể ở phả hệ, có thể xác định chắc chắn kiểu gene của 6 cá thể.', answer: true, explain: 'Đúng: I.1, I.2, I.3, I.4 (Aa) và II.1, II.4 (aa).' },
            { text: 'c) Nếu II.2 và II.3 đều dị hợp Aa và sinh người con đầu bình thường, xác suất người con đầu mang gene bệnh (Aa) là 2/3.', answer: true, explain: 'Đúng. Trong số con bình thường từ Aa × Aa có 1/3 AA và 2/3 Aa.' },
            { text: 'd) Bệnh Thalassemia lây qua tiếp xúc thông thường chứ không truyền từ bố mẹ sang con.', answer: false, explain: 'Sai. Đây là bệnh di truyền lặn trên NST thường.' }
          ]
        }
      ],
      medicalInfo: {
        mechanism: 'Đột biến gene tổng hợp chuỗi globin (α-globin hoặc β-globin) của hemoglobin khiến hồng cầu dễ vỡ, gây thiếu máu mạn tính, ứ sắt ở tim, gan và biến dạng xương.',
        vietnamContext: 'Việt Nam là một trong những nước có tỉ lệ người mang gene Thalassemia cao (khoảng 13% dân số, ước tính hơn 13 triệu người mang gene lành). Đây là bệnh di truyền phổ biến bậc nhất trong thực tế cộng đồng.',
        counseling: 'Xét nghiệm tổng phân tích tế bào máu và điện di huyết sắc tố tiền hôn nhân, kết hợp sàng lọc trước sinh (chọc ối, sinh thiết gai nhau) hoặc thụ tinh trong ống nghiệm sàng lọc phôi (PGT-M).'
      }
    },

    {
      id: 'huntington',
      name: 'Bệnh Huntington',
      shortName: 'Huntington',
      difficulty: 'Cơ bản',
      badgeColor: 'green',
      mode: 'autosomal_dominant',
      alleles: { dom: 'H', rec: 'h' },
      context: 'Bệnh Huntington gây thoái hóa tế bào thần kinh tiến triển (thường khởi phát ở tuổi trưởng thành). Khảo sát một gia đình qua 3 thế hệ.',
      clueNodes: ['I.1', 'I.2', 'II.1', 'II.3', 'III.1'],
      modeHint: 'Hãy chú ý hai chi tiết: (1) Bố mẹ I.1 × I.2 đều bị bệnh sinh con II.1 bình thường; (2) Bố II.3 bị bệnh sinh con gái III.1 bình thường.',
      modeExplanation: 'Bố mẹ I.1 × I.2 đều bị bệnh sinh con II.1 bình thường → Bệnh do gene trội. Bố II.3 bị bệnh sinh con gái III.1 bình thường → Gene không nằm trên X (vì nếu trội trên X thì bố XᴴY luôn truyền Xᴴ cho con gái khiến con gái bị bệnh). Vậy bệnh do gene trội trên NST thường.',
      walkthrough: [
        'I.1 × I.2 đều bị bệnh sinh ra II.1 bình thường → Allele gây bệnh là trội (H), allele bình thường là lặn (h).',
        'Bố II.3 bị bệnh sinh ra con gái III.1 bình thường → Loại trừ di truyền trội liên kết X. Gene nằm trên NST thường.',
        'Các cá thể bình thường (II.1, II.4, III.1) có kiểu gene đồng hợp lặn: hh.',
        'I.1 và I.2 bị bệnh nhưng sinh con II.1 (hh) → Đều có kiểu gene dị hợp: Hh.',
        'II.3 bị bệnh sinh con III.1 (hh) → Kiểu gene Hh. Con trai III.2 bị bệnh nhận allele h từ mẹ II.4 (hh) → Kiểu gene Hh.',
        'II.2 bị bệnh, bố mẹ Hh × Hh và chưa có đời con → Kiểu gene HH hoặc Hh (1/3 HH : 2/3 Hh).'
      ],
      genotypeOptions: ['HH', 'Hh', 'hh', 'HH hoặc Hh'],
      individuals: [
        { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 240, y: 70, correct: 'Hh', carrier: false, hint: 'Bị bệnh nhưng sinh con II.1 bình thường (hh).' },
        { id: 'I.2', gen: 1, sex: 'F', affected: true, x: 360, y: 70, correct: 'Hh', carrier: false, hint: 'Bị bệnh nhưng sinh con II.1 bình thường (hh).' },

        { id: 'II.1', gen: 2, sex: 'F', affected: false, x: 165, y: 195, correct: 'hh', carrier: false, hint: 'Bình thường với bệnh trội → đồng hợp lặn hh.' },
        { id: 'II.2', gen: 2, sex: 'F', affected: true, x: 290, y: 195, correct: 'HH hoặc Hh', carrier: false, hint: 'Bị bệnh, bố mẹ Hh × Hh và chưa có con để xác định chắc chắn.' },
        { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 425, y: 195, correct: 'Hh', carrier: false, hint: 'Bị bệnh nhưng có con gái III.1 bình thường (hh).' },
        { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 545, y: 195, correct: 'hh', carrier: false, hint: 'Bình thường → đồng hợp lặn hh.' },

        { id: 'III.1', gen: 3, sex: 'F', affected: false, x: 420, y: 325, correct: 'hh', carrier: false, hint: 'Bình thường → hh. Chi tiết này giúp loại trừ gene trên NST X.' },
        { id: 'III.2', gen: 3, sex: 'M', affected: true, x: 550, y: 325, correct: 'Hh', carrier: false, hint: 'Bị bệnh, mẹ II.4 bình thường (hh) luôn truyền allele h → III.2 là Hh.' }
      ],
      marriages: [
        { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.3'], sibY: 132 },
        { p1: 'II.3', p2: 'II.4', children: ['III.1', 'III.2'], sibY: 260 }
      ],
      expectedChild: { p1: 'II.3', p2: 'II.4', fatherGeno: 'Hh', motherGeno: 'hh', sibY: 260, x: 665, y: 325 },
      couplePresets: [
        { label: 'Cặp I.1 × I.2 (Hh × Hh)', father: 'Hh', mother: 'Hh' },
        { label: 'Cặp II.3 × II.4 (Hh × hh)', father: 'Hh', mother: 'hh' }
      ],
      quizzes: [
        {
          type: 'mcq',
          question: 'Nếu người II.2 kết hôn với một người đàn ông bình thường (hh), xác suất họ sinh con đầu lòng KHÔNG mắc bệnh Huntington là bao nhiêu?',
          options: ['1/2', '1/3', '2/3', '1/6'],
          answer: 1,
          explanation: 'II.2 có tỉ lệ 1/3 HH : 2/3 Hh. Phép lai với người bình thường (hh) chỉ sinh con hh khi II.2 là Hh (xác suất 2/3) và truyền allele h (xác suất 1/2). Vậy xác suất = (2/3) × (1/2) = 1/3.'
        },
        {
          type: 'mcq',
          question: 'Cặp vợ chồng II.3 × II.4 có xác suất sinh thêm một người CON TRAI bị bệnh Huntington là bao nhiêu?',
          options: ['1/4', '1/2', '3/4', '1/8'],
          answer: 0,
          explanation: 'II.3 (Hh) × II.4 (hh) cho 1/2 con bị bệnh (Hh). Nhân với xác suất con trai 1/2 → 1/2 × 1/2 = 1/4.'
        },
        {
          type: 'tf',
          question: 'Xét các phát biểu về bệnh Huntington trong phả hệ trên:',
          statements: [
            { text: 'a) Chỉ cần mang 1 allele đột biến H là cá thể đã biểu hiện bệnh.', answer: true, explain: 'Đúng, vì H là allele trội hoàn toàn.' },
            { text: 'b) Cặp vợ chồng II.3 × II.4 có khả năng sinh con bị bệnh ở lần sinh tiếp theo là 25%.', answer: false, explain: 'Sai. Hh × hh cho tỉ lệ 1/2 Hh (bị bệnh) : 1/2 hh (bình thường), tức là 50%.' },
            { text: 'c) Bệnh xuất hiện liên tục qua các thế hệ I, II, III (đặc trưng phổ biến của di truyền trội).', answer: true, explain: 'Đúng.' },
            { text: 'd) Có thể xác định chính xác kiểu gene của 7/8 cá thể trong phả hệ.', answer: true, explain: 'Đúng. Chỉ có II.2 là HH hoặc Hh.' }
          ]
        },
        {
          type: 'tf',
          question: 'Phân tích lập luận và tư vấn di truyền bệnh Huntington:',
          statements: [
            { text: 'a) Chi tiết bố II.3 bị bệnh sinh con gái III.1 bình thường giúp loại trừ quy luật trội liên kết NST X.', answer: true, explain: 'Đúng. Nếu trội trên X thì bố bệnh luôn truyền Xᴴ cho con gái khiến con gái phải bị bệnh.' },
            { text: 'b) Tất cả các cá thể bình thường (II.1, II.4, III.1) đều có kiểu gene đồng hợp lặn hh.', answer: true, explain: 'Đúng.' },
            { text: 'c) Nếu III.2 kết hôn với người bình thường (hh), toàn bộ con của họ chắc chắn mắc bệnh.', answer: false, explain: 'Sai. III.2 là Hh × hh cho 50% con hh bình thường.' },
            { text: 'd) Vì bệnh thường khởi phát muộn sau tuổi sinh sản nên xét nghiệm di truyền dự đoán rất có giá trị cho người có bố mẹ mắc bệnh.', answer: true, explain: 'Đúng.' }
          ]
        }
      ],
      medicalInfo: {
        mechanism: 'Đột biến lặp bộ ba CAG trên gene HTT (NST số 4) làm protein huntingtin bị gấp cuộn sai, tích tụ gây chết tế bào thần kinh vùng hạch nền và vỏ não.',
        vietnamContext: 'Bệnh thường khởi phát muộn (30–50 tuổi), dẫn đến múa giật, suy giảm nhận thức. Vì khởi phát sau tuổi sinh sản nên người mang gene bệnh dễ truyền lại cho con trước khi biết mình mắc bệnh.',
        counseling: 'Xét nghiệm di truyền dự đoán cho người có bố hoặc mẹ mắc bệnh, giúp chủ động kế hoạch hóa gia đình và sàng lọc phôi.'
      }
    },

    {
      id: 'hemophilia',
      name: 'Bệnh Máu khó đông (Hemophilia)',
      shortName: 'Máu khó đông',
      difficulty: 'Vận dụng',
      badgeColor: 'amber',
      mode: 'x_recessive',
      alleles: { dom: 'X^H', rec: 'X^h' },
      context: 'Khảo sát bệnh máu khó đông (thiếu yếu tố đông máu VIII). Biết rằng không xảy ra đột biến mới và người chồng II.4 đến từ gia đình hoàn toàn không mang gene bệnh.',
      clueNodes: ['I.1', 'I.2', 'II.1', 'II.3', 'III.2'],
      modeHint: 'Bệnh chỉ xuất hiện ở nam giới (II.1, III.2), di truyền ngắt quãng qua mẹ bình thường mang gene bệnh (I.2, II.3), và II.4 không mang gene bệnh.',
      modeExplanation: 'Bố mẹ bình thường sinh con trai bị bệnh → Bệnh do gene lặn. Vì người chồng II.4 không mang allele gây bệnh mà vẫn sinh con trai III.2 bị bệnh → Gene lặn nằm trên NST giới tính X (con trai nhận Xʰ từ mẹ II.3 và Y từ bố II.4).',
      walkthrough: [
        'II.3 × II.4 đều bình thường, II.4 không mang allele bệnh nhưng sinh con trai III.2 bị bệnh → Bệnh do gene lặn (Xʰ) nằm trên vùng không tương đồng của NST X.',
        'Các nam giới bình thường (I.1, II.2, II.4, III.3) đều có kiểu gene: XᴴY.',
        'Các nam giới bị bệnh (II.1, III.2) có kiểu gene: XʰY.',
        'I.2 bình thường sinh con trai II.1 (XʰY) → I.2 mang Xʰ từ đây suy ra kiểu gene: XᴴXʰ.',
        'II.3 bình thường sinh con trai III.2 (XʰY) → II.3 có kiểu gene: XᴴXʰ.',
        'III.1 (nữ bình thường) nhận Xᴴ từ bố II.4 (XᴴY) và có thể nhận Xᴴ hoặc Xʰ từ mẹ II.3 → XᴴXᴴ hoặc XᴴXʰ.'
      ],
      genotypeOptions: ['XᴴXᴴ', 'XᴴXʰ', 'XʰXʰ', 'XᴴXᴴ hoặc XᴴXʰ', 'XᴴY', 'XʰY'],
      individuals: [
        { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 240, y: 70, correct: 'XᴴY', carrier: false, hint: 'Nam giới bình thường chỉ có 1 NST X → XᴴY.' },
        { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 350, y: 70, correct: 'XᴴXʰ', carrier: true, hint: 'Bình thường nhưng truyền Xʰ cho con trai II.1 bị bệnh (XʰY).' },

        { id: 'II.1', gen: 2, sex: 'M', affected: true, x: 155, y: 195, correct: 'XʰY', carrier: false, hint: 'Nam giới bị bệnh lặn liên kết X → XʰY.' },
        { id: 'II.2', gen: 2, sex: 'M', affected: false, x: 275, y: 195, correct: 'XᴴY', carrier: false, hint: 'Nam giới bình thường → XᴴY.' },
        { id: 'II.3', gen: 2, sex: 'F', affected: false, x: 405, y: 195, correct: 'XᴴXʰ', carrier: true, hint: 'Bình thường nhưng sinh con trai III.2 (XʰY) → mang allele Xʰ.' },
        { id: 'II.4', gen: 2, sex: 'M', affected: false, x: 530, y: 195, correct: 'XᴴY', carrier: false, hint: 'Nam giới bình thường → XᴴY.' },

        { id: 'III.1', gen: 3, sex: 'F', affected: false, x: 390, y: 325, correct: 'XᴴXᴴ hoặc XᴴXʰ', carrier: false, hint: 'Nhận Xᴴ từ bố II.4, có thể nhận Xᴴ hoặc Xʰ từ mẹ II.3.' },
        { id: 'III.2', gen: 3, sex: 'M', affected: true, x: 500, y: 325, correct: 'XʰY', carrier: false, hint: 'Nam giới bị bệnh → XʰY.' },
        { id: 'III.3', gen: 3, sex: 'M', affected: false, x: 610, y: 325, correct: 'XᴴY', carrier: false, hint: 'Nam giới bình thường → XᴴY.' }
      ],
      marriages: [
        { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.3'], sibY: 132 },
        { p1: 'II.3', p2: 'II.4', children: ['III.1', 'III.2', 'III.3'], sibY: 260 }
      ],
      expectedChild: { p1: 'II.3', p2: 'II.4', fatherGeno: 'XᴴY', motherGeno: 'XᴴXʰ', sibY: 260, x: 275, y: 325 },
      couplePresets: [
        { label: 'Cặp I.1 × I.2 (XᴴY × XᴴXʰ)', father: 'XᴴY', mother: 'XᴴXʰ' },
        { label: 'Cặp II.3 × II.4 (XᴴXʰ × XᴴY)', father: 'XᴴY', mother: 'XᴴXʰ' }
      ],
      quizzes: [
        {
          type: 'mcq',
          question: 'Nếu người phụ nữ III.1 kết hôn với một người đàn ông bình thường (XᴴY), xác suất họ sinh một đứa con đầu lòng bị bệnh máu khó đông là bao nhiêu?',
          options: ['1/4', '1/8', '1/16', '1/2'],
          answer: 1,
          explanation: 'III.1 có xác suất 1/2 XᴴXᴴ : 1/2 XᴴXʰ. Để sinh con bị bệnh (chỉ có thể là con trai XʰY), III.1 phải là XᴴXʰ (1/2) và truyền Xʰ (1/2), chồng truyền Y (1/2). Xác suất = (1/2) × (1/2) × (1/2) = 1/8.'
        },
        {
          type: 'mcq',
          question: 'Trong gia đình II.3 × II.4, xác suất họ sinh thêm một người CON TRAI KHÔNG bị bệnh máu khó đông là bao nhiêu?',
          options: ['1/4 (25%)', '1/2 (50%)', '1/8 (12,5%)', '3/4 (75%)'],
          answer: 0,
          explanation: 'Phép lai XᴴXʰ × XᴴY tạo 1/4 XᴴXᴴ : 1/4 XᴴXʰ : 1/4 XᴴY : 1/4 XʰY. Tổ hợp con trai bình thường (XᴴY) chiếm 1/4.'
        },
        {
          type: 'tf',
          question: 'Đánh giá các phát biểu về bệnh máu khó đông trong phả hệ:',
          statements: [
            { text: 'a) Tỉ lệ nam giới mắc bệnh trong thực tế cao hơn nhiều so với nữ giới.', answer: true, explain: 'Đúng. Nam chỉ cần 1 allele Xʰ đã biểu hiện bệnh, còn nữ cần đồng hợp XʰXʰ.' },
            { text: 'b) Bố bị bệnh (XʰY) luôn truyền trực tiếp bệnh cho con trai ruột của mình.', answer: false, explain: 'Sai. Bố truyền NST Y cho con trai và truyền NST Xʰ cho con gái (di truyền chéo).' },
            { text: 'c) Xác suất cặp II.3 × II.4 sinh thêm một người con gái mang gene bệnh (XᴴXʰ) là 25%.', answer: true, explain: 'Đúng. XᴴXʰ × XᴴY sinh ra 1/4 XᴴXᴴ : 1/4 XᴴXʰ : 1/4 XᴴY : 1/4 XʰY.' },
            { text: 'd) Có thể xác định chắc chắn kiểu gene của 8/9 cá thể trong phả hệ.', answer: true, explain: 'Đúng. Chỉ có III.1 có hai khả năng XᴴXᴴ hoặc XᴴXʰ.' }
          ]
        },
        {
          type: 'tf',
          question: 'Kiểm tra suy luận nguồn gốc allele gây bệnh trong phả hệ Hemophilia:',
          statements: [
            { text: 'a) Cả I.2 và II.3 đều là phụ nữ bình thường nhưng mang allele gây bệnh (XᴴXʰ).', answer: true, explain: 'Đúng.' },
            { text: 'b) Người đàn ông II.1 nhận allele Xʰ trực tiếp từ bố I.1.', answer: false, explain: 'Sai. II.1 nhận Y từ bố I.1 và nhận Xʰ từ mẹ I.2.' },
            { text: 'c) Con gái bình thường III.1 có 50% khả năng mang allele lặn Xʰ.', answer: true, explain: 'Đúng.' },
            { text: 'd) Nếu II.1 (XʰY) kết hôn với phụ nữ đồng hợp trội XᴴXᴴ, 100% con gái của họ là người mang gene bệnh (XᴴXʰ).', answer: true, explain: 'Đúng. Mọi con gái đều nhận Xʰ từ bố II.1 và Xᴴ từ mẹ.' }
          ]
        }
      ],
      medicalInfo: {
        mechanism: 'Đột biến gene F8 nằm trên cánh dài NST X làm thiếu hụt yếu tố đông máu VIII (Hemophilia A). Vết thương nhỏ cũng có thể gây chảy máu kéo dài, xuất huyết khớp và nội tạng.',
        vietnamContext: 'Việt Nam ước tính có khoảng 6.200 người mắc Hemophilia; bệnh gắn liền với lịch sử di truyền nổi tiếng trong các hoàng gia châu Âu thế kỷ XIX–XX (từ Nữ hoàng Victoria).',
        counseling: 'Phụ nữ trong gia đình có người mắc bệnh nên xét nghiệm xác định tình trạng mang gene (XᴴXʰ) và chẩn đoán giới tính/gene thai nhi sớm nếu có nguy cơ.'
      }
    },

    {
      id: 'rickets',
      name: 'Còi xương kháng Vitamin D',
      shortName: 'Còi xương',
      difficulty: 'Vận dụng',
      badgeColor: 'amber',
      mode: 'x_dominant',
      alleles: { dom: 'X^D', rec: 'X^d' },
      context: 'Bệnh còi xương kháng vitamin D (giảm phosphate máu di truyền). Quan sát đặc điểm truyền bệnh từ người bố I.1 sang các con.',
      clueNodes: ['I.1', 'I.2', 'II.1', 'II.2', 'II.4'],
      modeHint: 'Chú ý người bố I.1 bị bệnh và mẹ I.2 bình thường: toàn bộ con gái (II.2, II.4) đều bị bệnh, còn con trai (II.1) bình thường!',
      modeExplanation: 'Bố I.1 bị bệnh truyền allele trội Xᴰ cho 100% con gái (khiến II.2 và II.4 đều bị bệnh) và truyền Y cho con trai (khiến II.1 bình thường) → Đặc trưng kinh điển của gene trội liên kết NST giới tính X.',
      walkthrough: [
        'Bố I.1 bị bệnh × mẹ I.2 bình thường → Toàn bộ con gái (II.2, II.4) bị bệnh, con trai (II.1) bình thường → Dấu hiệu đặc trưng của gene trội trên NST X (Xᴰ).',
        'I.1 (nam bị bệnh) có kiểu gene XᴰY; I.2 (nữ bình thường) có kiểu gene XᵈXᵈ.',
        'Các nam giới bình thường (II.1, II.3, III.4) có kiểu gene XᵈY; nữ giới bình thường (III.3) có kiểu gene XᵈXᵈ.',
        'Các con gái II.2 và II.4 bị bệnh, nhận Xᵈ từ mẹ I.2 (XᵈXᵈ) và Xᴰ từ bố → Kiểu gene XᴰXᵈ.',
        'Ở thế hệ III: III.1 (nữ bệnh) nhận Xᵈ từ bố II.3 (XᵈY) → XᴰXᵈ; III.2 (nam bệnh) → XᴰY.'
      ],
      genotypeOptions: ['XᴰXᴰ', 'XᴰXᵈ', 'XᵈXᵈ', 'XᴰXᴰ hoặc XᴰXᵈ', 'XᴰY', 'XᵈY'],
      individuals: [
        { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 240, y: 70, correct: 'XᴰY', carrier: false, hint: 'Nam giới bị bệnh trội liên kết X → XᴰY.' },
        { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 360, y: 70, correct: 'XᵈXᵈ', carrier: false, hint: 'Nữ bình thường với bệnh trội trên X → đồng hợp lặn XᵈXᵈ.' },

        { id: 'II.1', gen: 2, sex: 'M', affected: false, x: 155, y: 195, correct: 'XᵈY', carrier: false, hint: 'Nam bình thường nhận Y từ bố I.1 và Xᵈ từ mẹ I.2.' },
        { id: 'II.2', gen: 2, sex: 'F', affected: true, x: 300, y: 195, correct: 'XᴰXᵈ', carrier: false, hint: 'Nữ bị bệnh, nhận Xᴰ từ bố I.1 và Xᵈ từ mẹ I.2.' },
        { id: 'II.3', gen: 2, sex: 'M', affected: false, x: 430, y: 195, correct: 'XᵈY', carrier: false, hint: 'Nam bình thường → XᵈY.' },
        { id: 'II.4', gen: 2, sex: 'F', affected: true, x: 565, y: 195, correct: 'XᴰXᵈ', carrier: false, hint: 'Nữ bị bệnh, nhận Xᴰ từ bố I.1 và Xᵈ từ mẹ I.2.' },

        { id: 'III.1', gen: 3, sex: 'F', affected: true, x: 225, y: 325, correct: 'XᴰXᵈ', carrier: false, hint: 'Nữ bị bệnh, nhận Xᵈ từ bố II.3 (XᵈY) nên chắc chắn dị hợp XᴰXᵈ.' },
        { id: 'III.2', gen: 3, sex: 'M', affected: true, x: 325, y: 325, correct: 'XᴰY', carrier: false, hint: 'Nam bị bệnh → XᴰY.' },
        { id: 'III.3', gen: 3, sex: 'F', affected: false, x: 425, y: 325, correct: 'XᵈXᵈ', carrier: false, hint: 'Nữ bình thường → XᵈXᵈ.' },
        { id: 'III.4', gen: 3, sex: 'M', affected: false, x: 525, y: 325, correct: 'XᵈY', carrier: false, hint: 'Nam bình thường → XᵈY.' }
      ],
      marriages: [
        { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.4'], sibY: 132 },
        { p1: 'II.2', p2: 'II.3', children: ['III.1', 'III.2', 'III.3', 'III.4'], sibY: 260 }
      ],
      expectedChild: { p1: 'II.2', p2: 'II.3', fatherGeno: 'XᵈY', motherGeno: 'XᴰXᵈ', sibY: 260, x: 635, y: 325 },
      couplePresets: [
        { label: 'Cặp I.1 × I.2 (XᴰY × XᵈXᵈ)', father: 'XᴰY', mother: 'XᵈXᵈ' },
        { label: 'Cặp II.2 × II.3 (XᴰXᵈ × XᵈY)', father: 'XᵈY', mother: 'XᴰXᵈ' }
      ],
      quizzes: [
        {
          type: 'mcq',
          question: 'Nếu người đàn ông III.2 kết hôn với một người phụ nữ bình thường (XᵈXᵈ), tỉ lệ con gái bị bệnh của họ là bao nhiêu?',
          options: ['0%', '50%', '100%', '25%'],
          answer: 2,
          explanation: 'III.2 có kiểu gene XᴰY. Khi kết hôn với nữ XᵈXᵈ, toàn bộ con gái đều nhận Xᴰ từ bố nên 100% con gái bị bệnh (XᴰXᵈ).'
        },
        {
          type: 'mcq',
          question: 'Cặp vợ chồng II.2 × II.3 có xác suất sinh thêm một người con BÌNH THƯỜNG (không mắc bệnh) là bao nhiêu?',
          options: ['25%', '50%', '75%', '100%'],
          answer: 1,
          explanation: 'II.2 (XᴰXᵈ) × II.3 (XᵈY) sinh 1/4 XᴰXᵈ : 1/4 XᵈXᵈ : 1/4 XᴰY : 1/4 XᵈY. Tỉ lệ con bình thường = 1/4 + 1/4 = 1/2 (50%).'
        },
        {
          type: 'tf',
          question: 'Nhận xét về quy luật di truyền của bệnh còi xương kháng vitamin D:',
          statements: [
            { text: 'a) Trong quần thể, nữ giới có xu hướng mắc bệnh trội trên X nhiều hơn nam giới (gần gấp đôi).', answer: true, explain: 'Đúng, vì nữ có 2 NST X nên cơ hội nhận allele trội Xᴰ cao hơn nam.' },
            { text: 'b) Mẹ dị hợp tử XᴰXᵈ lấy chồng bình thường sẽ sinh con trai với 50% nguy cơ mắc bệnh.', answer: true, explain: 'Đúng. Trong số con trai sinh ra, 1/2 nhận Xᴰ từ mẹ nên bị bệnh.' },
            { text: 'c) Có thể xác định chính xác kiểu gene của cả 10/10 cá thể trong phả hệ.', answer: true, explain: 'Đúng.' },
            { text: 'd) Bố bị bệnh (XᴰY) không bao giờ truyền trực tiếp bệnh này cho con trai ruột.', answer: true, explain: 'Đúng, vì bố luôn truyền NST Y cho con trai.' }
          ]
        },
        {
          type: 'tf',
          question: 'Phân tích các cặp hôn nhân và đặc điểm lâm sàng:',
          statements: [
            { text: 'a) Tất cả phụ nữ bị bệnh trong phả hệ (II.2, II.4, III.1) đều mang kiểu gene dị hợp XᴰXᵈ.', answer: true, explain: 'Đúng.' },
            { text: 'b) Nếu III.1 (XᴰXᵈ) kết hôn với nam giới bình thường (XᵈY), xác suất sinh được một người con trai bị bệnh là 25%.', answer: true, explain: 'Đúng. 1/4 XᴰY = 25%.' },
            { text: 'c) Nếu III.3 (XᵈY? Không, III.3 là nữ XᵈXᵈ) kết hôn với nam giới bình thường (XᵈY), mọi người con đều bình thường.', answer: true, explain: 'Đúng. XᵈXᵈ × XᵈY cho 100% con bình thường.' },
            { text: 'd) Bệnh còi xương kháng vitamin D dễ dàng chữa khỏi hoàn toàn chỉ bằng cách uống vitamin D liều thông thường.', answer: false, explain: 'Sai. Cần phối hợp bổ sung phosphate và dạng vitamin D hoạt hóa (calcitriol) theo chỉ định bác sĩ.' }
          ]
        }
      ],
      medicalInfo: {
        mechanism: 'Đột biến gene PHEX trên NST X làm rối loạn tái hấp thu phosphate ở thận, khiến xương kém khoáng hóa, chân cong hình chữ O/X dù đã bổ sung vitamin D thông thường.',
        vietnamContext: 'Thường bị nhầm lẫn với còi xương thiếu dinh dưỡng thông thường ở trẻ nhỏ, dẫn đến điều trị sai cách.',
        counseling: 'Phát hiện sớm ở trẻ có bố/mẹ mắc bệnh giúp bổ sung phosphate và calcitriol kịp thời, hạn chế biến dạng xương.'
      }
    },

    {
      id: 'lhon',
      name: 'Bệnh thần kinh thị giác Leber (LHON)',
      shortName: 'Bệnh Leber (LHON)',
      difficulty: 'Khám phá',
      badgeColor: 'purple',
      mode: 'mitochondrial',
      alleles: { dom: 'mtDNA lành', rec: 'mtDNA đột biến' },
      context: 'Bệnh teo dây thần kinh thị giác di truyền Leber gây giảm thị lực đột ngột. Quan sát sự khác biệt giữa nhánh gia đình của II.2 (mẹ bệnh) và II.3 (bố bệnh).',
      clueNodes: ['I.2', 'II.2', 'II.3', 'III.1', 'III.2', 'III.3', 'III.4'],
      modeHint: 'So sánh con của mẹ bệnh II.2 (III.1, III.2 đều bệnh) với con của bố bệnh II.3 và mẹ lành II.4 (III.3, III.4 đều bình thường)!',
      modeExplanation: 'Bệnh di truyền 100% theo dòng mẹ: Mẹ bị bệnh sinh ra tất cả các con (cả trai và gái) đều bị bệnh; còn bố bị bệnh lấy mẹ bình thường thì tất cả các con đều bình thường → Đây là di truyền ngoài nhân (gene nằm trên DNA ty thể).',
      walkthrough: [
        'I.2 (mẹ) bị bệnh → Toàn bộ các con II.2 (nữ) và II.3 (nam) đều bị bệnh.',
        'Nhánh II.1 (bố bình thường) × II.2 (mẹ bị bệnh) → Cả III.1 (nam) và III.2 (nữ) đều bị bệnh.',
        'Nhánh II.3 (bố bị bệnh) × II.4 (mẹ bình thường) → Cả III.3 (nam) và III.4 (nữ) đều bình thường.',
        'Kết luận: Hợp tử nhận gần như toàn bộ tế bào chất (chứa ty thể) từ trứng của mẹ, tinh trùng hầu như không truyền ty thể cho hợp tử → Di truyền ngoài nhân theo dòng mẹ.'
      ],
      genotypeOptions: ['mtDNA bình thường', 'mtDNA đột biến'],
      individuals: [
        { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 225, y: 70, correct: 'mtDNA bình thường', carrier: false, hint: 'Không mang đột biến ty thể.' },
        { id: 'I.2', gen: 1, sex: 'F', affected: true, x: 345, y: 70, correct: 'mtDNA đột biến', carrier: false, hint: 'Mang mtDNA đột biến và truyền cho toàn bộ tế bào trứng.' },

        { id: 'II.1', gen: 2, sex: 'M', affected: false, x: 105, y: 195, correct: 'mtDNA bình thường', carrier: false, hint: 'Bình thường → mtDNA bình thường.' },
        { id: 'II.2', gen: 2, sex: 'F', affected: true, x: 225, y: 195, correct: 'mtDNA đột biến', carrier: false, hint: 'Nhận ty thể đột biến từ mẹ I.2.' },
        { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 430, y: 195, correct: 'mtDNA đột biến', carrier: false, hint: 'Nhận ty thể đột biến từ mẹ I.2 nhưng không truyền được cho con.' },
        { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 550, y: 195, correct: 'mtDNA bình thường', carrier: false, hint: 'Bình thường → mtDNA bình thường.' },

        { id: 'III.1', gen: 3, sex: 'M', affected: true, x: 115, y: 325, correct: 'mtDNA đột biến', carrier: false, hint: 'Nhận tế bào chất (ty thể) từ trứng của mẹ II.2.' },
        { id: 'III.2', gen: 3, sex: 'F', affected: true, x: 215, y: 325, correct: 'mtDNA đột biến', carrier: false, hint: 'Nhận tế bào chất (ty thể) từ trứng của mẹ II.2.' },
        { id: 'III.3', gen: 3, sex: 'M', affected: false, x: 440, y: 325, correct: 'mtDNA bình thường', carrier: false, hint: 'Nhận ty thể bình thường từ trứng của mẹ II.4 (dù bố II.3 bị bệnh).' },
        { id: 'III.4', gen: 3, sex: 'F', affected: false, x: 540, y: 325, correct: 'mtDNA bình thường', carrier: false, hint: 'Nhận ty thể bình thường từ trứng của mẹ II.4.' }
      ],
      marriages: [
        { p1: 'I.1', p2: 'I.2', children: ['II.2', 'II.3'], sibY: 132 },
        { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 },
        { p1: 'II.3', p2: 'II.4', children: ['III.3', 'III.4'], sibY: 260 }
      ],
      expectedChild: { p1: 'II.1', p2: 'II.2', fatherGeno: 'mtDNA bình thường', motherGeno: 'mtDNA đột biến', sibY: 260, x: 320, y: 325 },
      couplePresets: [
        { label: 'Mẹ bệnh × Bố bình thường (II.1 × II.2)', father: 'mtDNA bình thường', mother: 'mtDNA đột biến' },
        { label: 'Bố bệnh × Mẹ bình thường (II.3 × II.4)', father: 'mtDNA đột biến', mother: 'mtDNA bình thường' }
      ],
      quizzes: [
        {
          type: 'mcq',
          question: 'Tại sao người đàn ông II.3 bị bệnh nhưng tất cả các con (III.3, III.4) đều bình thường?',
          options: [
            'Vì gene gây bệnh nằm trên NST X nên chỉ truyền cho con gái',
            'Vì tinh trùng hầu như chỉ truyền nhân, không truyền tế bào chất (ty thể) cho hợp tử',
            'Vì allele bệnh bị át chế bởi allele trội của mẹ II.4',
            'Vì đột biến đã tự phục hồi ở thế hệ III'
          ],
          answer: 1,
          explanation: 'Trong thụ tinh, tế bào trứng cung cấp hầu hết tế bào chất (chứa ty thể) cho hợp tử, còn tinh trùng gần như chỉ truyền bộ NST trong nhân.'
        },
        {
          type: 'mcq',
          question: 'Nếu người phụ nữ III.2 kết hôn với người đàn ông bình thường và sinh 2 người con, xác suất cả 2 người con đều nhận mtDNA đột biến là bao nhiêu?',
          options: ['25%', '50%', '75%', '100%'],
          answer: 3,
          explanation: 'Mẹ III.2 mang mtDNA đột biến nên 100% tế bào trứng đều chứa ty thể đột biến; cả 2 người con đều nhận mtDNA này (1 × 1 = 100%).'
        },
        {
          type: 'tf',
          question: 'Đánh giá các phát biểu về di truyền ngoài nhân (SGK Sinh học 12 - KNTT):',
          statements: [
            { text: 'a) Kết quả phép lai thuận và phép lai nghịch cho tỉ lệ kiểu hình khác nhau.', answer: true, explain: 'Đúng. Tính trạng luôn biểu hiện theo dòng mẹ.' },
            { text: 'b) Nếu III.2 kết hôn với người đàn ông bình thường, mọi người con của họ đều nhận mtDNA đột biến từ III.2.', answer: true, explain: 'Đúng.' },
            { text: 'c) Tỉ lệ phân li kiểu hình tuân theo quy luật Mendel 3:1.', answer: false, explain: 'Sai. Di truyền ngoài nhân không tuân theo các quy luật phân li của Mendel.' },
            { text: 'd) Nếu người đàn ông III.1 kết hôn với phụ nữ mang mtDNA bình thường, mọi người con đều bình thường.', answer: true, explain: 'Đúng. Con nhận ty thể từ người mẹ bình thường.' }
          ]
        },
        {
          type: 'tf',
          question: 'Kiểm tra nhận biết bản chất sinh học của bệnh ty thể Leber:',
          statements: [
            { text: 'a) Tính trạng bệnh di truyền hoàn toàn theo dòng mẹ qua tế bào chất của trứng.', answer: true, explain: 'Đúng.' },
            { text: 'b) Gene gây bệnh nằm trên phân tử DNA vòng nhỏ bên trong ty thể.', answer: true, explain: 'Đúng.' },
            { text: 'c) Mọi con trai sinh ra từ mẹ bị bệnh II.2 đều không truyền tiếp bệnh này cho đời con của mình.', answer: true, explain: 'Đúng, vì tinh trùng không truyền ty thể cho hợp tử.' },
            { text: 'd) Bệnh Leber xảy ra do đột biến gene nằm trên NST giới tính X.', answer: false, explain: 'Sai. Bệnh nằm trên DNA ty thể (ngoài nhân).' }
          ]
        }
      ],
      medicalInfo: {
        mechanism: 'Đột biến điểm trên DNA ty thể (mtDNA) làm suy giảm chuỗi chuyền electron hô hấp tế bào, dẫn đến thiếu hụt ATP cho tế bào hạch võng mạc và dây thần kinh thị giác.',
        vietnamContext: 'Hiện tượng di truyền theo dòng mẹ là nội dung trọng tâm trong bài Di truyền gene ngoài nhân (SGK Sinh học 12 — Kết nối tri thức).',
        counseling: 'Y học hiện đại đang ứng dụng kỹ thuật "chuyển nhân / thay thế ty thể" (kết hợp nhân của trứng mẹ với tế bào chất chứa ty thể lành từ trứng người hiến tặng) để sinh con khỏe mạnh.'
      }
    },

    {
      id: 'colorblindness',
      name: 'Bệnh Mù màu đỏ - lục',
      shortName: 'Mù màu',
      difficulty: 'Vận dụng',
      badgeColor: 'amber',
      mode: 'x_recessive',
      alleles: { dom: 'X^M', rec: 'X^m' },
      context: 'Khảo sát bệnh mù màu đỏ - lục trong một gia đình (biết bệnh do đột biến một gene trên NST giới tính, không phát sinh đột biến mới).',
      clueNodes: ['I.1', 'I.2', 'II.2', 'II.3', 'III.1'],
      modeHint: 'Quan sát người bố I.1 bình thường × mẹ I.2 bình thường sinh con trai II.1 bị bệnh; sau đó mẹ II.2 bình thường × bố II.3 bị bệnh sinh ra con gái III.1 bị bệnh!',
      modeExplanation: 'Bố mẹ I.1 × I.2 bình thường sinh con II.1 bị bệnh → Bệnh do gene lặn. Vì gene nằm trên vùng không tương đồng của NST X, con gái III.1 bị bệnh (XᵐXᵐ) nhận một allele Xᵐ từ bố II.3 (XᵐY) và một allele Xᵐ từ mẹ dị hợp II.2 (XᴹXᵐ).',
      walkthrough: [
        'Bệnh do allele lặn Xᵐ nằm trên vùng không tương đồng của NST giới tính X.',
        'Các nam giới bình thường (I.1, II.4, III.3) có kiểu gene XᴹY; các nam giới bị bệnh (II.1, II.3) có kiểu gene XᵐY.',
        'I.2 bình thường sinh con trai II.1 (XᵐY) → I.2 mang allele Xᵐ → Kiểu gene XᴹXᵐ.',
        'III.1 là nữ bị bệnh → Đồng hợp lặn XᵐXᵐ, nhận Xᵐ từ cả bố II.3 (XᵐY) và mẹ II.2 → Mẹ II.2 là XᴹXᵐ.',
        'III.2 (nữ bình thường) nhận Xᵐ từ bố II.3 (XᵐY) và Xᴹ từ mẹ II.2 → Kiểu gene XᴹXᵐ.'
      ],
      genotypeOptions: ['XᴹXᴹ', 'XᴹXᵐ', 'XᵐXᵐ', 'XᴹXᴹ hoặc XᴹXᵐ', 'XᴹY', 'XᵐY'],
      individuals: [
        { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 240, y: 70, correct: 'XᴹY', carrier: false, hint: 'Nam bình thường → XᴹY.' },
        { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 355, y: 70, correct: 'XᴹXᵐ', carrier: true, hint: 'Bình thường nhưng sinh con trai II.1 bị bệnh (XᵐY).' },

        { id: 'II.1', gen: 2, sex: 'M', affected: true, x: 145, y: 195, correct: 'XᵐY', carrier: false, hint: 'Nam bị bệnh lặn trên X → XᵐY.' },
        { id: 'II.2', gen: 2, sex: 'F', affected: false, x: 280, y: 195, correct: 'XᴹXᵐ', carrier: true, hint: 'Bình thường nhưng sinh con gái III.1 bị bệnh (XᵐXᵐ).' },
        { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 410, y: 195, correct: 'XᵐY', carrier: false, hint: 'Nam bị bệnh → XᵐY.' },
        { id: 'II.4', gen: 2, sex: 'M', affected: false, x: 550, y: 195, correct: 'XᴹY', carrier: false, hint: 'Nam bình thường → XᴹY.' },

        { id: 'III.1', gen: 3, sex: 'F', affected: true, x: 235, y: 325, correct: 'XᵐXᵐ', carrier: false, hint: 'Nữ giới bị bệnh mù màu → đồng hợp lặn XᵐXᵐ.' },
        { id: 'III.2', gen: 3, sex: 'F', affected: false, x: 345, y: 325, correct: 'XᴹXᵐ', carrier: true, hint: 'Nữ bình thường có bố II.3 bị bệnh (XᵐY) nên chắc chắn nhận Xᵐ từ bố → XᴹXᵐ.' },
        { id: 'III.3', gen: 3, sex: 'M', affected: false, x: 455, y: 325, correct: 'XᴹY', carrier: false, hint: 'Nam bình thường → XᴹY.' }
      ],
      marriages: [
        { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.4'], sibY: 132 },
        { p1: 'II.2', p2: 'II.3', children: ['III.1', 'III.2', 'III.3'], sibY: 260 }
      ],
      expectedChild: { p1: 'II.2', p2: 'II.3', fatherGeno: 'XᵐY', motherGeno: 'XᴹXᵐ', sibY: 260, x: 575, y: 325 },
      couplePresets: [
        { label: 'Cặp I.1 × I.2 (XᴹY × XᴹXᵐ)', father: 'XᴹY', mother: 'XᴹXᵐ' },
        { label: 'Cặp II.2 × II.3 (XᴹXᵐ × XᵐY)', father: 'XᵐY', mother: 'XᴹXᵐ' }
      ],
      quizzes: [
        {
          type: 'mcq',
          question: 'Cặp vợ chồng II.2 × II.3 có xác suất sinh thêm một người con gái bị bệnh mù màu là bao nhiêu?',
          options: ['1/4 (25%)', '1/2 (50%)', '1/8 (12,5%)', '0%'],
          answer: 0,
          explanation: 'Phép lai XᵐY × XᴹXᵐ cho 1/4 XᴹXᵐ : 1/4 XᵐXᵐ : 1/4 XᴹY : 1/4 XᵐY. Vậy xác suất sinh con gái bị bệnh (XᵐXᵐ) là 1/4.'
        },
        {
          type: 'mcq',
          question: 'Nếu người phụ nữ III.1 kết hôn với một người đàn ông nhìn màu bình thường (XᴹY), nhận định nào sau đây ĐÚNG về các con của họ?',
          options: [
            '100% con trai bị mù màu, 100% con gái nhìn màu bình thường',
            '50% con trai bị mù màu, 50% con gái bị mù màu',
            'Tất cả các con cả trai và gái đều bị mù màu',
            'Tất cả các con cả trai và gái đều bình thường'
          ],
          answer: 0,
          explanation: 'III.1 (XᵐXᵐ) × XᴹY sinh 1/2 XᴹXᵐ (gái bình thường mang gene) và 1/2 XᵐY (trai bị mù màu).'
        },
        {
          type: 'tf',
          question: 'Đánh giá các nhận định về phả hệ bệnh mù màu đỏ - lục:',
          statements: [
            { text: 'a) Có thể xác định chính xác kiểu gene của cả 9/9 cá thể trong phả hệ.', answer: true, explain: 'Đúng. Cả 9 cá thể đều có đủ dữ kiện để xác định duy nhất kiểu gene.' },
            { text: 'b) Phụ nữ vẫn có thể mắc bệnh mù màu nếu đồng thời nhận allele Xᵐ từ cả bố và mẹ.', answer: true, explain: 'Đúng, như trường hợp của III.1 trong phả hệ.' },
            { text: 'c) Nếu III.2 kết hôn với người đàn ông bình thường (XᴹY), con gái của họ có thể bị bệnh mù màu.', answer: false, explain: 'Sai. Bố XᴹY luôn truyền Xᴹ cho con gái nên con gái 100% nhìn màu bình thường.' },
            { text: 'd) Xác suất cặp II.2 × II.3 sinh thêm một người con trai bình thường (XᴹY) là 25%.', answer: true, explain: 'Đúng. Tổ hợp XᴹY chiếm 1/4 = 25%.' }
          ]
        },
        {
          type: 'tf',
          question: 'Kiểm tra suy luận và ứng dụng thực tế về bệnh mù màu đỏ - lục:',
          statements: [
            { text: 'a) Cả II.2 và III.2 đều có kiểu gene dị hợp XᴹXᵐ.', answer: true, explain: 'Đúng.' },
            { text: 'b) Ông ngoại I.1 bị mù màu là nguồn gốc truyền trực tiếp allele Xᵐ cho mẹ II.2.', answer: false, explain: 'Sai. Trong phả hệ này I.1 bình thường (XᴹY), người truyền Xᵐ cho II.2 là bà ngoại I.2 (XᴹXᵐ).' },
            { text: 'c) Nếu III.3 kết hôn với phụ nữ đồng hợp trội XᴹXᴹ, mọi người con của họ đều nhìn màu bình thường.', answer: true, explain: 'Đúng. XᴹY × XᴹXᴹ chỉ tạo XᴹXᴹ và XᴹY.' },
            { text: 'd) Kiểm tra bằng bảng Ishihara là phương pháp phổ biến để phát hiện sớm tật mù màu đỏ - lục.', answer: true, explain: 'Đúng.' }
          ]
        }
      ],
      medicalInfo: {
        mechanism: 'Đột biến các gene OPN1LW / OPN1MW nằm trên NST X làm tế bào nón ở võng mạc thiếu hoặc sai lệch sắc tố cảm nhận ánh sáng đỏ - lục.',
        vietnamContext: 'Khoảng 8% nam giới và 0,5% nữ giới trên thế giới mắc mù màu đỏ - lục. Bệnh ảnh hưởng đến lựa chọn một số nghề nghiệp (lái xe, phi công, điện tử, hội họa...).',
        counseling: 'Kiểm tra bằng bảng Ishihara giúp phát hiện sớm ở trẻ em để định hướng học tập và nghề nghiệp phù hợp.'
      }
    },

    {
      id: 'pku',
      name: 'Bệnh Phenylketonuria (PKU)',
      shortName: 'PKU',
      difficulty: 'Cơ bản',
      badgeColor: 'green',
      mode: 'autosomal_recessive',
      alleles: { dom: 'P', rec: 'p' },
      context: 'Bệnh rối loạn chuyển hóa phenylalanin (PKU) trong SGK Sinh học 12 — Kết nối tri thức. Giả sử mọi cá thể không ăn kiêng đặc biệt và không có đột biến mới.',
      clueNodes: ['I.1', 'I.2', 'II.1', 'II.2', 'II.3', 'III.2'],
      modeHint: 'Cặp bố mẹ I.1 × I.2 bình thường sinh con gái II.1 bị bệnh PKU!',
      modeExplanation: 'Bố mẹ I.1 × I.2 bình thường sinh con gái II.1 bị bệnh → Bệnh do gene lặn (p) nằm trên NST thường quy định.',
      walkthrough: [
        'I.1 × I.2 bình thường sinh con gái II.1 bị bệnh → Gene lặn trên NST thường (P > p).',
        'II.1 và III.2 bị bệnh → Kiểu gene đồng hợp lặn pp.',
        'I.1, I.2 (sinh con II.1 pp) và II.2, II.3 (sinh con III.2 pp) đều có kiểu gene dị hợp Pp.',
        'II.4, III.1, III.3 bình thường sinh từ bố mẹ Pp × Pp và chưa có thông tin đời con → PP hoặc Pp (1/3 PP : 2/3 Pp).'
      ],
      genotypeOptions: ['PP', 'Pp', 'pp', 'PP hoặc Pp'],
      individuals: [
        { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 240, y: 70, correct: 'Pp', carrier: true, hint: 'Bình thường nhưng sinh con gái II.1 bị bệnh (pp).' },
        { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 360, y: 70, correct: 'Pp', carrier: true, hint: 'Bình thường nhưng sinh con gái II.1 bị bệnh (pp).' },

        { id: 'II.1', gen: 2, sex: 'F', affected: true, x: 145, y: 195, correct: 'pp', carrier: false, hint: 'Bị bệnh PKU → đồng hợp lặn pp.' },
        { id: 'II.2', gen: 2, sex: 'M', affected: false, x: 285, y: 195, correct: 'Pp', carrier: true, hint: 'Bình thường nhưng sinh con III.2 bị bệnh (pp).' },
        { id: 'II.3', gen: 2, sex: 'F', affected: false, x: 420, y: 195, correct: 'Pp', carrier: true, hint: 'Bình thường nhưng sinh con III.2 bị bệnh (pp).' },
        { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 560, y: 195, correct: 'PP hoặc Pp', carrier: false, hint: 'Bố mẹ Pp × Pp, chưa có đời con → 1/3 PP : 2/3 Pp.' },

        { id: 'III.1', gen: 3, sex: 'M', affected: false, x: 250, y: 325, correct: 'PP hoặc Pp', carrier: false, hint: 'Bố mẹ Pp × Pp, chưa có đời con → 1/3 PP : 2/3 Pp.' },
        { id: 'III.2', gen: 3, sex: 'F', affected: true, x: 355, y: 325, correct: 'pp', carrier: false, hint: 'Bị bệnh PKU → pp.' },
        { id: 'III.3', gen: 3, sex: 'F', affected: false, x: 460, y: 325, correct: 'PP hoặc Pp', carrier: false, hint: 'Bố mẹ Pp × Pp, chưa có đời con → 1/3 PP : 2/3 Pp.' }
      ],
      marriages: [
        { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.4'], sibY: 132 },
        { p1: 'II.2', p2: 'II.3', children: ['III.1', 'III.2', 'III.3'], sibY: 260 }
      ],
      expectedChild: { p1: 'II.2', p2: 'II.3', fatherGeno: 'Pp', motherGeno: 'Pp', sibY: 260, x: 575, y: 325 },
      couplePresets: [
        { label: 'Cặp I.1 × I.2 (Pp × Pp)', father: 'Pp', mother: 'Pp' },
        { label: 'Cặp II.2 × II.3 (Pp × Pp)', father: 'Pp', mother: 'Pp' }
      ],
      quizzes: [
        {
          type: 'mcq',
          question: 'Nếu người III.1 kết hôn với một người có kiểu gene giống II.4 (không bị bệnh, bố mẹ dị hợp Pp), xác suất con đầu lòng của họ bị bệnh PKU là bao nhiêu?',
          options: ['1/9', '1/6', '1/4', '1/12'],
          answer: 0,
          explanation: 'Cả III.1 và II.4 đều có tỉ lệ 1/3 PP : 2/3 Pp. Xác suất sinh con pp = (2/3) × (2/3) × (1/4) = 1/9.'
        },
        {
          type: 'mcq',
          question: 'Xác suất cặp vợ chồng II.2 × II.3 sinh thêm một người CON GÁI không bị bệnh PKU là bao nhiêu?',
          options: ['3/8', '3/4', '1/4', '1/8'],
          answer: 0,
          explanation: 'Pp × Pp cho 3/4 con không bị bệnh. Nhân với xác suất sinh con gái (1/2) → 3/4 × 1/2 = 3/8.'
        },
        {
          type: 'tf',
          question: 'Đánh giá các phát biểu về bệnh PKU và ứng dụng y học trong SGK Sinh học 12:',
          statements: [
            { text: 'a) Trẻ mang kiểu gene pp nếu được phát hiện sớm và ăn kiêng giảm amino acid phenylalanin vẫn có thể phát triển trí tuệ bình thường.', answer: true, explain: 'Đúng. Đây là ví dụ kinh điển về tương tác giữa kiểu gene và môi trường (dinh dưỡng) giúp phòng tránh biểu hiện bệnh.' },
            { text: 'b) Sàng lọc sơ sinh bằng xét nghiệm máu gót chân giúp phát hiện sớm PKU ngay trong những ngày đầu sau sinh.', answer: true, explain: 'Đúng.' },
            { text: 'c) Chế độ ăn kiêng giúp biến đổi kiểu gene của người bệnh từ pp thành PP.', answer: false, explain: 'Sai. Chế độ ăn chỉ điều chỉnh kiểu hình (mức độ biểu hiện bệnh), không làm thay đổi kiểu gene pp.' },
            { text: 'd) Có thể xác định chính xác kiểu gene của 6/9 cá thể trong phả hệ.', answer: true, explain: 'Đúng. 4 người dị hợp (I.1, I.2, II.2, II.3) và 2 người bệnh (II.1, III.2).' }
          ]
        },
        {
          type: 'tf',
          question: 'Phân tích kiểu gene và xác suất trong phả hệ PKU:',
          statements: [
            { text: 'a) Trong phả hệ có đúng 4 cá thể chắc chắn mang kiểu gene dị hợp Pp.', answer: true, explain: 'Đúng: I.1, I.2, II.2, II.3.' },
            { text: 'b) Người II.4 có xác suất mang kiểu gene dị hợp Pp là 2/3.', answer: true, explain: 'Đúng.' },
            { text: 'c) Nếu III.1 kết hôn với III.2 (pp), xác suất sinh con bị bệnh là 1/3.', answer: true, explain: 'Đúng. III.1 (1/3 PP : 2/3 Pp) × pp → xác suất sinh con pp = (2/3) × (1/2) = 1/3.' },
            { text: 'd) Bệnh PKU do gene nằm trên NST X nên chỉ biểu hiện ở nữ giới.', answer: false, explain: 'Sai. Gene nằm trên NST thường.' }
          ]
        }
      ],
      medicalInfo: {
        mechanism: 'Đột biến gene PAH làm thiếu enzyme chuyển hóa amino acid phenylalanin thành tyrosin, khiến phenylalanin ứ đọng gây độc cho tế bào thần kinh và chậm phát triển trí tuệ.',
        vietnamContext: 'Bệnh PKU được đưa trực tiếp vào chương trình sàng lọc sơ sinh miễn phí hoặc phổ cập tại nhiều bệnh viện phụ sản ở Việt Nam.',
        counseling: 'Phát hiện sớm qua lấy máu gót chân sau sinh 48–72 giờ và áp dụng chế độ dinh dưỡng ít phenylalanin từ nhỏ giúp trẻ phát triển bình thường.'
      }
    },

    {
      id: 'polydactyly',
      name: 'Tật Thừa ngón tay (Polydactyly)',
      shortName: 'Thừa ngón',
      difficulty: 'Cơ bản',
      badgeColor: 'green',
      mode: 'autosomal_dominant',
      alleles: { dom: 'D', rec: 'd' },
      context: 'Khảo sát tật thừa ngón tay/chân trong một gia đình qua 3 thế hệ (trường hợp biểu hiện hoàn toàn, không có đột biến mới).',
      clueNodes: ['II.3', 'II.4', 'III.1'],
      modeHint: 'Chú ý cặp bố mẹ II.3 × II.4 đều bị tật thừa ngón nhưng sinh ra con gái III.1 có bàn tay bình thường!',
      modeExplanation: 'Bố mẹ II.3 × II.4 đều mang tật thừa ngón sinh ra con gái III.1 bình thường → Allele gây tật là trội (D). Vì bố II.3 mang tật nhưng con gái III.1 bình thường → Loại trừ trội trên NST X. Vậy tật do gene trội trên NST thường.',
      walkthrough: [
        'Cặp II.3 × II.4 đều thừa ngón sinh con gái III.1 bình thường → Allele gây tật là trội (D) nằm trên NST thường (loại trừ X-trội vì bố II.3 không truyền tính trạng cho con gái III.1).',
        'Các cá thể bình thường (I.1, II.2, III.1) có kiểu gene đồng hợp lặn dd.',
        'I.2 bị tật sinh con II.2 (dd) → Dd; II.1 bị tật có bố I.1 (dd) → Dd.',
        'II.3 và II.4 đều bị tật và sinh con III.1 (dd) → Đều có kiểu gene dị hợp Dd.',
        'III.2 bị tật sinh từ cặp Dd × Dd → Có thể là DD hoặc Dd (1/3 DD : 2/3 Dd).'
      ],
      genotypeOptions: ['DD', 'Dd', 'dd', 'DD hoặc Dd'],
      individuals: [
        { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 240, y: 70, correct: 'dd', carrier: false, hint: 'Bình thường với tính trạng trội → đồng hợp lặn dd.' },
        { id: 'I.2', gen: 1, sex: 'F', affected: true, x: 360, y: 70, correct: 'Dd', carrier: false, hint: 'Thừa ngón nhưng sinh con II.2 bình thường (dd) → Dd.' },

        { id: 'II.1', gen: 2, sex: 'F', affected: true, x: 165, y: 195, correct: 'Dd', carrier: false, hint: 'Thừa ngón, nhận allele d từ bố I.1 (dd) → Dd.' },
        { id: 'II.2', gen: 2, sex: 'M', affected: false, x: 295, y: 195, correct: 'dd', carrier: false, hint: 'Bình thường → dd.' },
        { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 425, y: 195, correct: 'Dd', carrier: false, hint: 'Thừa ngón nhưng sinh con gái III.1 bình thường (dd) → Dd.' },
        { id: 'II.4', gen: 2, sex: 'F', affected: true, x: 555, y: 195, correct: 'Dd', carrier: false, hint: 'Thừa ngón nhưng sinh con gái III.1 bình thường (dd) → Dd.' },

        { id: 'III.1', gen: 3, sex: 'F', affected: false, x: 425, y: 325, correct: 'dd', carrier: false, hint: 'Bình thường → dd.' },
        { id: 'III.2', gen: 3, sex: 'M', affected: true, x: 555, y: 325, correct: 'DD hoặc Dd', carrier: false, hint: 'Bố mẹ Dd × Dd, chưa có đời con → 1/3 DD : 2/3 Dd.' }
      ],
      marriages: [
        { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.3'], sibY: 132 },
        { p1: 'II.3', p2: 'II.4', children: ['III.1', 'III.2'], sibY: 260 }
      ],
      expectedChild: { p1: 'II.3', p2: 'II.4', fatherGeno: 'Dd', motherGeno: 'Dd', sibY: 260, x: 665, y: 325 },
      couplePresets: [
        { label: 'Cặp I.1 × I.2 (dd × Dd)', father: 'dd', mother: 'Dd' },
        { label: 'Cặp II.3 × II.4 (Dd × Dd)', father: 'Dd', mother: 'Dd' }
      ],
      quizzes: [
        {
          type: 'mcq',
          question: 'Cặp vợ chồng II.3 × II.4 có xác suất sinh thêm một người con bình thường (5 ngón) là bao nhiêu?',
          options: ['1/4 (25%)', '1/2 (50%)', '3/4 (75%)', '1/3 (33,3%)'],
          answer: 0,
          explanation: 'Cả II.3 và II.4 đều dị hợp Dd. Phép lai Dd × Dd cho 3/4 thừa ngón (1 DD : 2 Dd) và 1/4 bình thường (dd).'
        },
        {
          type: 'mcq',
          question: 'Nếu người II.1 kết hôn với người có kiểu gene bình thường (dd), xác suất họ sinh được một người CON TRAI bị tật thừa ngón là bao nhiêu?',
          options: ['1/4', '1/2', '3/8', '1/8'],
          answer: 0,
          explanation: 'II.1 (Dd) × dd cho 1/2 con thừa ngón (Dd). Nhân với xác suất sinh con trai (1/2) → 1/2 × 1/2 = 1/4.'
        },
        {
          type: 'tf',
          question: 'Nhận xét về tật thừa ngón tay trong phả hệ:',
          statements: [
            { text: 'a) Có 7/8 người trong phả hệ xác định được chính xác kiểu gene.', answer: true, explain: 'Đúng. Chỉ có III.2 là DD hoặc Dd.' },
            { text: 'b) Nếu III.2 kết hôn với người có kiểu gene bình thường (dd), xác suất sinh con bình thường là 1/3.', answer: true, explain: 'Đúng. III.2 có tỉ lệ 1/3 DD : 2/3 Dd; xác suất sinh con dd = (2/3) × (1/2) = 1/3.' },
            { text: 'c) Tật thừa ngón chỉ xảy ra ở nam giới.', answer: false, explain: 'Sai. Gene nằm trên NST thường nên gặp ở cả nam và nữ.' },
            { text: 'd) Cặp II.3 × II.4 đều thừa ngón sinh con gái III.1 bình thường chứng tỏ tính trạng do gene trội trên NST thường.', answer: true, explain: 'Đúng.' }
          ]
        },
        {
          type: 'tf',
          question: 'Phân tích sâu hơn về kiểu gene và xác suất trong gia đình thừa ngón:',
          statements: [
            { text: 'a) Allele quy định tật thừa ngón là allele trội D.', answer: true, explain: 'Đúng.' },
            { text: 'b) Người III.2 có xác suất mang kiểu gene đồng hợp trội DD là 1/3.', answer: true, explain: 'Đúng. Dd × Dd tạo 1/3 DD : 2/3 Dd trong số các con biểu hiện trội.' },
            { text: 'c) Nếu I.1 × I.2 sinh thêm con, xác suất con mang tật thừa ngón là 75%.', answer: false, explain: 'Sai. I.1 (dd) × I.2 (Dd) cho xác suất sinh con thừa ngón là 50%.' },
            { text: 'd) Người II.2 có kiểu gene đồng hợp lặn dd nên không thể truyền allele gây tật cho đời con.', answer: true, explain: 'Đúng.' }
          ]
        }
      ],
      medicalInfo: {
        mechanism: 'Đột biến trội trên các gene điều hòa sự hình thành chi trong giai đoạn phôi thai (ví dụ vùng điều hòa gene SHH hoặc GLI3) khiến bàn tay/bàn chân mọc thêm ngón thứ 6.',
        vietnamContext: 'Là tật bẩm sinh khá quen thuộc ngoài thực tế lâm sàng, có thể quan sát trực quan bằng siêu âm thai hoặc ngay sau sinh.',
        counseling: 'Đa số trường hợp thừa ngón đơn độc không ảnh hưởng trí tuệ và có thể phẫu thuật chỉnh hình thẩm mỹ an toàn cho trẻ nhỏ.'
      }
    },

    {
      id: 'y_trait',
      name: 'Tật Dính ngón tay 2-3',
      shortName: 'Dính ngón 2-3',
      difficulty: 'Khám phá',
      badgeColor: 'purple',
      mode: 'y_linked',
      alleles: { dom: 'Y', rec: 'Yᵃ' },
      context: 'Khảo sát một tính trạng di truyền hiếm gặp (dính ngón tay 2-3 hoặc túm lông ở vành tai) qua 3 thế hệ trong một dòng họ.',
      clueNodes: ['I.1', 'II.2', 'II.3', 'III.1', 'III.3'],
      modeHint: 'Nhìn theo đường truyền từ ông I.1 → con trai II.3 → cháu trai III.3; trong khi con gái II.2 và toàn bộ nữ giới đều bình thường!',
      modeExplanation: 'Tính trạng chỉ biểu hiện ở nam giới và truyền trực tiếp 100% từ bố sang con trai (I.1 → II.3 → III.3), không bao giờ truyền qua nữ giới (II.2 bình thường và con trai III.1 cũng bình thường) → Di truyền thẳng trên vùng không tương đồng của NST Y.',
      walkthrough: [
        '100% người mang tật đều là nam giới và truyền trực tiếp từ bố sang tất cả con trai (I.1 → II.3 → III.3).',
        'Con gái II.2 bình thường, lấy chồng bình thường II.1 sinh con trai III.1 cũng bình thường → Không truyền qua nữ giới.',
        'Kết luận: Gene nằm trên vùng không tương đồng của NST giới tính Y (di truyền thẳng).',
        'Nữ giới (I.2, II.2, II.4, III.2, III.4) có cặp NST XX; nam bình thường (II.1, III.1) là XY; nam biểu hiện tật (I.1, II.3, III.3) là XYᵃ.'
      ],
      genotypeOptions: ['XX', 'XY', 'XYᵃ'],
      individuals: [
        { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 240, y: 70, correct: 'XYᵃ', carrier: false, hint: 'Nam giới mang tính trạng trên Y → XYᵃ.' },
        { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 360, y: 70, correct: 'XX', carrier: false, hint: 'Nữ giới không có NST Y → XX.' },

        { id: 'II.1', gen: 2, sex: 'M', affected: false, x: 110, y: 195, correct: 'XY', carrier: false, hint: 'Nam giới bình thường → XY.' },
        { id: 'II.2', gen: 2, sex: 'F', affected: false, x: 225, y: 195, correct: 'XX', carrier: false, hint: 'Nữ giới nhận X từ bố I.1 nên không mang Yᵃ → XX.' },
        { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 390, y: 195, correct: 'XYᵃ', carrier: false, hint: 'Con trai nhận NST Yᵃ trực tiếp từ bố I.1 → XYᵃ.' },
        { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 510, y: 195, correct: 'XX', carrier: false, hint: 'Nữ giới → XX.' },

        { id: 'III.1', gen: 3, sex: 'M', affected: false, x: 115, y: 325, correct: 'XY', carrier: false, hint: 'Nhận NST Y bình thường từ bố II.1 → XY.' },
        { id: 'III.2', gen: 3, sex: 'F', affected: false, x: 220, y: 325, correct: 'XX', carrier: false, hint: 'Nữ giới → XX.' },
        { id: 'III.3', gen: 3, sex: 'M', affected: true, x: 395, y: 325, correct: 'XYᵃ', carrier: false, hint: 'Nhận NST Yᵃ từ bố II.3 → XYᵃ.' },
        { id: 'III.4', gen: 3, sex: 'F', affected: false, x: 505, y: 325, correct: 'XX', carrier: false, hint: 'Nữ giới → XX.' }
      ],
      marriages: [
        { p1: 'I.1', p2: 'I.2', children: ['II.2', 'II.3'], sibY: 132 },
        { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 },
        { p1: 'II.3', p2: 'II.4', children: ['III.3', 'III.4'], sibY: 260 }
      ],
      expectedChild: { p1: 'II.3', p2: 'II.4', fatherGeno: 'XYᵃ', motherGeno: 'XX', sibY: 260, x: 615, y: 325 },
      couplePresets: [
        { label: 'Cặp II.3 × II.4 (XYᵃ × XX)', father: 'XYᵃ', mother: 'XX' },
        { label: 'Cặp II.1 × II.2 (XY × XX)', father: 'XY', mother: 'XX' }
      ],
      quizzes: [
        {
          type: 'mcq',
          question: 'Nếu người đàn ông III.3 kết hôn với một người phụ nữ bình thường (XX), xác suất sinh được một người con trai mang tật dính ngón 2-3 là bao nhiêu?',
          options: ['1/2 (50%)', '1/4 (25%)', '100%', '0%'],
          answer: 0,
          explanation: 'III.3 (XYᵃ) × XX sinh 1/2 con trai XYᵃ (mang tật) và 1/2 con gái XX (bình thường). Vậy xác suất sinh con trai mang tật là 1/2.'
        },
        {
          type: 'mcq',
          question: 'Nếu cặp vợ chồng II.3 × II.4 sinh thêm một người con và biết trước đứa con này là CON TRAI, xác suất đứa con trai đó mang tật dính ngón 2-3 là bao nhiêu?',
          options: ['100%', '50%', '25%', '0%'],
          answer: 0,
          explanation: 'Vì đã biết đứa con là con trai nên chắc chắn nhận NST Yᵃ từ bố II.3 (XYᵃ), do đó xác suất mang tật là 100%.'
        },
        {
          type: 'tf',
          question: 'Đánh giá các đặc điểm của di truyền liên kết với NST Y:',
          statements: [
            { text: 'a) Tính trạng chỉ xuất hiện ở giới dị giao tử XY (nam giới ở người).', answer: true, explain: 'Đúng.' },
            { text: 'b) Bố mang tính trạng trên Y sẽ truyền cho 100% con trai của mình.', answer: true, explain: 'Đúng, vì mọi con trai đều nhận NST Y từ bố.' },
            { text: 'c) Con gái của người bố mang tật có thể truyền ngầm tính trạng này cho cháu trai ngoại.', answer: false, explain: 'Sai. Con gái chỉ nhận X từ bố, hoàn toàn không nhận NST Y.' },
            { text: 'd) Có thể xác định chắc chắn kiểu gene của cả 10/10 cá thể trong phả hệ.', answer: true, explain: 'Đúng.' }
          ]
        },
        {
          type: 'tf',
          question: 'Kiểm tra nhận định về các thế hệ trong phả hệ tật dính ngón 2-3:',
          statements: [
            { text: 'a) Nếu cặp I.1 × I.2 sinh thêm con gái, xác suất con gái mang tật này là 0%.', answer: true, explain: 'Đúng. Con gái nhận X từ bố nên không bao giờ nhận NST Yᵃ.' },
            { text: 'b) Mọi con trai sinh ra từ cặp II.1 × II.2 đều bình thường (XY).', answer: true, explain: 'Đúng, vì bố II.1 có kiểu gene XY bình thường.' },
            { text: 'c) Tật dính ngón 2-3 di truyền theo quy luật phân li độc lập với cặp NST thường.', answer: true, explain: 'Đúng, vì NST giới tính phân li độc lập với các cặp NST thường.' },
            { text: 'd) Con gái của người đàn ông III.3 có thể biểu hiện tật dính ngón 2-3 nếu lấy chồng bình thường.', answer: false, explain: 'Sai. Nữ giới không có NST Y.' }
          ]
        }
      ],
      medicalInfo: {
        mechanism: 'Gene nằm trên vùng không tương đồng của NST giới tính Y nên không có allele tương ứng trên X; mọi allele trên Y đều biểu hiện ngay ở nam giới.',
        vietnamContext: 'Trong SGK Sinh học 12 — Kết nối tri thức, đây là quy luật "di truyền thẳng" giúp học sinh phân biệt rõ với di truyền chéo (trên X) và di truyền theo dòng mẹ (ngoài nhân).',
        counseling: 'Ngoài các tật nhẹ trên Y, vùng NST Y còn chứa cụm gene AZF liên quan đến sinh tinh; xét nghiệm mất đoạn Y giúp chẩn đoán nguyên nhân vô sinh nam.'
      }
    }
  ]
};
