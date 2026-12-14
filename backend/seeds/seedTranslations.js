// Migration riêng cho seed cũ. Mặc định chỉ xem trước, --apply mới ghi MongoDB.
require('dotenv').config();
const mongoose = require('mongoose');
const { backfillTranslations } = require('./helpers/seedTranslations');

async function main() {
  const args = process.argv.slice(2);
  if (args.some(x => !['--dry-run','--apply'].includes(x)) || (args.includes('--dry-run') && args.includes('--apply'))) {
    throw new Error('Dùng --dry-run hoặc --apply, không dùng đồng thời.');
  }
  const apply = args.includes('--apply');
  if (!process.env.SEED_MONGO_URI) throw new Error('Chưa cấu hình SEED_MONGO_URI');
  // Chỉ dùng database demo giống npm run seed. Không fallback sang MONGO_URI.
  await mongoose.connect(process.env.SEED_MONGO_URI, { dbName: 'craftroots_demo', autoIndex: false, autoCreate: false });
  if (mongoose.connection.name !== 'craftroots_demo') throw new Error('Database Seed không hợp lệ');
  console.log(`Database: ${mongoose.connection.name} | ${apply ? 'APPLY' : 'DRY RUN — không ghi dữ liệu'}`);
  const groups = [
    ['regions', require('../models/Region')],
    ['craftDirectories', require('../models/CraftDirectory')],
    ['villages', require('../models/Village')],
    ['crafts', require('../models/Craft')],
    ['artifacts', require('../models/Artifact')],
  ];
  const totals = { matched: 0, missing: 0, planned: 0, fields: 0, updated: 0, conflicts: 0, skipped: 0, preserved: 0 };
  for (const [kind, Model] of groups) {
    const result = await backfillTranslations(Model, kind, { apply });
    for (const key of Object.keys(totals)) totals[key] += result[key];
  }
  console.log('Tổng:', totals);
  if (!apply) console.log('Kiểm tra kết quả, sau đó chạy npm run seed:translations -- --apply để lưu.');
}
main().catch(error => {
  console.error('Bổ sung bản dịch thất bại:', error.message);
  process.exitCode = 1;
}).finally(() => mongoose.disconnect());
