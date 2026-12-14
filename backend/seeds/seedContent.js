// Mặc định chỉ xem trước. --apply mới ghi dữ liệu demo.
require('dotenv').config();
const mongoose = require('mongoose');
const { backfillContent } = require('./helpers/expandHeritage');
async function main() {
  const args = process.argv.slice(2);
  if (args.some(a=>!['--dry-run','--apply'].includes(a)) || (args.includes('--dry-run')&&args.includes('--apply'))) throw new Error('Chỉ dùng --dry-run hoặc --apply');
  const apply = args.includes('--apply');
  if (!process.env.SEED_MONGO_URI) throw new Error('Chưa cấu hình SEED_MONGO_URI');
  await mongoose.connect(process.env.SEED_MONGO_URI,{dbName:'craftroots_demo',autoIndex:false,autoCreate:false});
  if (mongoose.connection.name !== 'craftroots_demo') throw new Error('Database Seed không hợp lệ');
  console.log(`Database: ${mongoose.connection.name} | ${apply?'APPLY':'DRY RUN — không ghi'}`);
  const groups = [['villages',require('../models/Village')],['crafts',require('../models/Craft')],['artifacts',require('../models/Artifact')]];
  const total = {};
  for (const [kind,Model] of groups) {
    const stats = await backfillContent(Model,kind,{apply});
    for (const [key,n] of Object.entries(stats)) total[key]=(total[key]||0)+n;
  }
  console.log('Tổng:',total);
  if (!apply) console.log('Kiểm tra kết quả rồi chạy npm run seed:content -- --apply để lưu.');
}
main().catch(err=>{console.error('Nâng cấp nội dung seed thất bại:',err.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
