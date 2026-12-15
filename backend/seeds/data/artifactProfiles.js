// Kích thước, niên đại và tác giả đều là dữ liệu giả lập, KHÔNG phải hồ sơ hiện vật thật.
const rows = [
  ['binh-gom-bat-trang','bat-trang','30 × 18 cm'],
  ['chum-gom-thanh-ha','thanh-ha','35 × 28 cm'],
  ['binh-gom-bau-truc','bau-truc','28 × 20 cm'],
  ['khan-lua-van-phuc','van-phuc','160 × 40 cm'],
  ['tui-vai-lanh-lung-tam','lung-tam','32 × 28 cm'],
  ['khan-choang-long-khanh','long-khanh','150 × 45 cm'],
  ['non-la-phu-cam','phu-cam','40 × 20 cm'],
  ['chieu-hoa-dinh-yen','dinh-yen','180 × 100 cm'],
  ['hop-son-mai-tuong-binh-hiep','tuong-binh-hiep','20 × 12 × 8 cm'],
  ['cuoc-ren-phuc-sen','phuc-sen','Chưa đo / Not measured'],
  ['lu-huong-dong','phuong-duc','22 × 18 cm'],
  ['tranh-go-kim-bong','kim-bong','40 × 40 cm'],
];
const artisans = new Map(require('./artisansAdditional').map(a => [a.email,a]));
const seeds = new Map(require('./artifacts').map(a => [a.slug,a]));
module.exports = Object.fromEntries(rows.map(([slug,key,size]) => {
  const a = artisans.get(`artisan-demo-${key}@craftroots.test`);
  const seed = seeds.get(slug);
  if (!seed || !a || seed.craftSlug !== a.craftSlug || seed.villageSlug !== a.villageSlug) throw new Error(`Hồ sơ mẫu không khớp: ${slug}`);
  return [slug, {
    artisanName: `${a.fullName} (demo / hư cấu)`,
    period: 'Đương đại (niên đại giả định, demo)',
    dimensions: size.includes('Not measured') ? size : `${size} (kích thước giả định, demo)`,
    en: {
      period: 'Contemporary (assumed date, demo)',
      dimensions: size.includes('Not measured') ? 'Not measured (demo)' : `${size} (assumed dimensions, demo)`,
    },
  }];
}));
