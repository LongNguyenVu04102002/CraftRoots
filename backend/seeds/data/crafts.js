// DỮ LIỆU MẪU NGHỀ THỦ CÔNG
const crafts = [
  // 1. Nghề làm gốm
  {
    name: "Nghề làm gốm",
    slug: "nghe-lam-gom",
    directorySlug: "gom-su",
    villageSlugs: [
      "lang-gom-bat-trang",
      "lang-gom-phu-lang",
      "lang-gom-thanh-ha",
      "lang-gom-bau-truc",
      "lang-gom-tan-van",
    ],
    description: "Nghề chế tác các sản phẩm thủ công từ đất sét.",
    materials: ["Đất sét", "Men gốm", "Nước"],
    tools: ["Bàn xoay", "Lò nung", "Dụng cụ tạo hình"],
    processSteps: [
      { title: "Chuẩn bị đất", order: 1 },
      { title: "Tạo hình sản phẩm", order: 2 },
      { title: "Trang trí và hoàn thiện", order: 3 },
      { title: "Nung sản phẩm", order: 4 },
    ],
  },

  // 2. Nghề dệt lụa
  {
    name: "Nghề dệt lụa",
    slug: "nghe-det-lua",
    directorySlug: "det-may-lua",
    villageSlugs: ["lang-lua-van-phuc"],
    description: "Nghề tạo ra những sản phẩm lụa mềm mại từ sợi tơ tằm.",
    materials: ["Tơ tằm", "Thuốc nhuộm"],
    tools: ["Khung cửi", "Con thoi"],
    processSteps: [
      { title: "Chuẩn bị sợi tơ", order: 1 },
      { title: "Dệt vải", order: 2 },
      { title: "Hoàn thiện sản phẩm", order: 3 },
    ],
  },

  // 3. Nghề dệt lanh
  {
    name: "Nghề dệt lanh",
    slug: "nghe-det-lanh",
    directorySlug: "det-may-lua",
    villageSlugs: ["lang-det-lanh-lung-tam"],
    description: "Nghề dệt vải từ sợi lanh mang bản sắc văn hóa vùng cao.",
    materials: ["Sợi lanh", "Màu nhuộm"],
    tools: ["Khung dệt", "Dụng cụ se sợi"],
    processSteps: [
      { title: "Chuẩn bị sợi lanh", order: 1 },
      { title: "Dệt vải", order: 2 },
      { title: "Trang trí hoa văn", order: 3 },
    ],
  },

  // 4. Nghề dệt khăn
  {
    name: "Nghề dệt khăn choàng",
    slug: "nghe-det-khan",
    directorySlug: "det-may-lua",
    villageSlugs: ["lang-det-long-khanh"],
    description: "Nghề dệt các loại khăn phục vụ đời sống thường ngày.",
    materials: ["Sợi cotton", "Sợi màu"],
    tools: ["Khung dệt", "Con thoi"],
    processSteps: [
      { title: "Chuẩn bị sợi", order: 1 },
      { title: "Dệt khăn", order: 2 },
      { title: "Hoàn thiện", order: 3 },
    ],
  },

  // 5. Nghề làm nón lá
  {
    name: "Nghề làm nón lá",
    slug: "nghe-lam-non-la",
    directorySlug: "may-tre-den",
    villageSlugs: ["lang-non-phu-cam"],
    description: "Nghề chế tác nón lá thủ công mang nét đẹp truyền thống.",
    materials: ["Lá nón", "Tre", "Chỉ"],
    tools: ["Khung nón", "Kim khâu"],
    processSteps: [
      { title: "Chuẩn bị lá và vành nón", order: 1 },
      { title: "Xếp lá lên khuôn", order: 2 },
      { title: "Khâu và hoàn thiện nón", order: 3 },
    ],
  },

  // 6. Nghề dệt chiếu
  {
    name: "Nghề dệt chiếu",
    slug: "nghe-det-chieu",
    directorySlug: "may-tre-den",
    villageSlugs: ["lang-chieu-dinh-yen"],
    description: "Nghề tạo ra các sản phẩm chiếu từ nguyên liệu thực vật.",
    materials: ["Sợi lác", "Sợi đay", "Màu nhuộm"],
    tools: ["Khung dệt chiếu"],
    processSteps: [
      { title: "Chuẩn bị nguyên liệu", order: 1 },
      { title: "Phối màu và dệt chiếu", order: 2 },
      { title: "Hoàn thiện sản phẩm", order: 3 },
    ],
  },

  // 7. Nghề sơn mài
  {
    name: "Nghề sơn mài",
    slug: "nghe-son-mai",
    directorySlug: "son-mai",
    villageSlugs: ["lang-son-mai-tuong-binh-hiep"],
    description: "Nghề trang trí bề mặt sản phẩm bằng kỹ thuật sơn mài.",
    materials: ["Sơn", "Gỗ", "Vỏ trứng", "Vỏ trai"],
    tools: ["Bút vẽ", "Dụng cụ đánh bóng"],
    processSteps: [
      { title: "Chuẩn bị cốt sản phẩm", order: 1 },
      { title: "Trang trí và phủ sơn", order: 2 },
      { title: "Mài và đánh bóng", order: 3 },
    ],
  },

  // 8. Nghề rèn
  {
    name: "Nghề rèn kim loại",
    slug: "nghe-ren-kim-loai",
    directorySlug: "kim-loai",
    villageSlugs: ["lang-ren-phuc-sen"],
    description: "Nghề chế tác các dụng cụ kim loại phục vụ lao động.",
    materials: ["Sắt", "Thép"],
    tools: ["Búa", "Đe", "Kìm"],
    processSteps: [
      { title: "Chuẩn bị nguyên liệu", order: 1 },
      { title: "Tạo hình", order: 2 },
      { title: "Kiểm tra và hoàn thiện", order: 3 },
    ],
  },

  // 9. Nghề đúc đồng
  {
    name: "Nghề đúc đồng",
    slug: "nghe-duc-dong",
    directorySlug: "kim-loai",
    villageSlugs: ["lang-nghe-phuong-duc"],
    description: "Nghề chế tác các sản phẩm thủ công và mỹ nghệ bằng đồng.",
    materials: ["Đồng", "Đất làm khuôn"],
    tools: ["Khuôn đúc", "Dụng cụ đánh bóng"],
    processSteps: [
      { title: "Thiết kế mẫu", order: 1 },
      { title: "Đúc sản phẩm", order: 2 },
      { title: "Hoàn thiện sản phẩm", order: 3 },
    ],
  },

  // 10. Nghề mộc
  {
    name: "Nghề mộc truyền thống",
    slug: "nghe-moc",
    directorySlug: "go-dieu-khac",
    villageSlugs: ["lang-moc-kim-bong"],
    description: "Nghề chế tác đồ gỗ và trang trí bằng nghệ thuật chạm khắc.",
    materials: ["Gỗ", "Vật liệu hoàn thiện"],
    tools: ["Cưa", "Bào", "Đục"],
    processSteps: [
      { title: "Lựa chọn nguyên liệu", order: 1 },
      { title: "Tạo hình và chạm khắc", order: 2 },
      { title: "Hoàn thiện sản phẩm", order: 3 },
    ],
  },
];

module.exports = crafts;
