// Tất cả là nhân vật hư cấu dùng riêng cho database demo.
module.exports = [
  { email: 'artisan@craftroots.test', fullName: 'Nguyễn Hoài An', status: 'VERIFIED', years: 12, bio: 'Hồ sơ mẫu: yêu thích gốm thủ công, có kinh nghiệm tạo hình và giới thiệu giá trị nghề truyền thống.', craftSlug: 'nghe-lam-gom', villageSlug: 'lang-gom-bat-trang' },
  { email: 'artisan-draft@craftroots.test', fullName: 'Trần Thanh Bình', status: 'DRAFT', years: 0, bio: '' },
  { email: 'artisan-pending@craftroots.test', fullName: 'Lê Minh Châu', status: 'PENDING', years: 5, bio: 'Hồ sơ mẫu: quan tâm đến nghề dệt lụa và mong muốn chia sẻ kiến thức về hoa văn truyền thống.', craftSlug: 'nghe-det-lua', villageSlug: 'lang-lua-van-phuc' },
  { email: 'artisan-correction@craftroots.test', fullName: 'Phạm Ngọc Dung', status: 'CHANGES_REQUESTED', years: 7, bio: 'Hồ sơ mẫu: tìm hiểu sản phẩm dệt lanh và các họa tiết thủ công của cộng đồng vùng cao.', craftSlug: 'nghe-det-lanh', villageSlug: 'lang-det-lanh-lung-tam' },
  { email: 'artisan-rejected@craftroots.test', fullName: 'Đỗ Hải Hà', status: 'REJECTED', years: 3, bio: 'Hồ sơ mẫu: muốn đóng góp thông tin về nghề làm nón lá và các sản phẩm truyền thống.', craftSlug: 'nghe-lam-non-la', villageSlug: 'lang-non-phu-cam' },
  { email: 'artisan-revoked@craftroots.test', fullName: 'Vũ Gia Khánh', status: 'SUSPENDED', years: 9, bio: 'Hồ sơ mẫu: từng tham gia giới thiệu sản phẩm gỗ và các hình thức trang trí thủ công.', craftSlug: 'nghe-moc', villageSlug: 'lang-moc-kim-bong' },
  { email: 'artisan-update@craftroots.test', fullName: 'Bùi Thảo Linh', status: 'VERIFIED', years: 8, bio: 'Hồ sơ mẫu: nghiên cứu các sản phẩm sơn mài và giới thiệu nét đẹp trang trí thủ công.', craftSlug: 'nghe-son-mai', villageSlug: 'lang-son-mai-tuong-binh-hiep', pending: true },
  ...require('./artisansAdditional'),
];
