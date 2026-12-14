// Mặc định dry-run. Chỉ ghi vào craftroots_demo khi có --apply.
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Artisan = require('../models/Artisan');
const Craft = require('../models/Craft');
const Village = require('../models/Village');
const Artifact = require('../models/Artifact');
const fixtures = require('./data/artisansAdditional');
const seedArtisans = require('./seedArtisans');
const {loadSlugMap} = require('./helpers/loadSlugMap');
const {backfillArtifactProfiles} = require('./helpers/seedProfiles');
const note = 'Dữ liệu nghệ nhân hư cấu phục vụ demo CraftRoots';
async function main() {
  const args=process.argv.slice(2);
  if(args.some(a=>!['--dry-run','--apply'].includes(a)) || (args.includes('--dry-run')&&args.includes('--apply'))) throw new Error('Chỉ dùng --dry-run hoặc --apply');
  const apply=args.includes('--apply');
  if(!process.env.SEED_MONGO_URI) throw new Error('Chưa cấu hình SEED_MONGO_URI');
  await mongoose.connect(process.env.SEED_MONGO_URI,{dbName:'craftroots_demo',autoIndex:false,autoCreate:false});
  if(mongoose.connection.name!=='craftroots_demo') throw new Error('Database Seed không hợp lệ');
  console.log(`Database: ${mongoose.connection.name} | ${apply?'APPLY':'DRY RUN — không ghi'}`);
  const admin=await User.findOne({email:'admin@craftroots.test',role:'ADMIN',accountStatus:'ACTIVE'}).select('_id').lean();
  if(!admin) throw new Error('Không tìm thấy Admin demo đang hoạt động. Cần có seed nền trước.');
  const [craftMap,villageMap]=await Promise.all([loadSlugMap(Craft,{isDeleted:false}),loadSlugMap(Village,{isDeleted:false})]);
  const users=await User.find({email:{$in:fixtures.map(f=>f.email)}}).select('email role accountStatus artisanAccess').lean();
  const accounts=new Map(users.map(u=>[u.email,u]));
  const existingProfiles=await Artisan.find({userId:{$in:users.map(u=>u._id)}}).select('userId').lean();
  const existing=new Set(existingProfiles.map(p=>String(p.userId)));
  const eligible=[]; let newUsers=0,newProfiles=0,skipped=0;
  for(const f of fixtures) {
    if((f.craftSlug&&!craftMap.has(f.craftSlug))||!villageMap.has(f.villageSlug)) {skipped++; console.log(`  ${f.email}: thiếu nghề/làng, bỏ qua`);continue;}
    const u=accounts.get(f.email);
    if(u&&(u.role!=='ARTISAN'||u.accountStatus!=='ACTIVE'||u.artisanAccess?.grantNote!==note)) {skipped++;console.log(`  ${f.email}: tài khoản khác seed hoặc đã đổi quyền, bỏ qua`);continue;}
    if(u&&existing.has(String(u._id))) {console.log(`  ${f.email}: đã có hồ sơ, giữ nguyên`);continue;}
    if(!u) newUsers++;
    newProfiles++; eligible.push(f);
    console.log(`  ${f.email}: ${u?'tạo hồ sơ còn thiếu':'tạo tài khoản và hồ sơ'}`);
  }
  console.log('Nghệ nhân dự kiến:',{newUsers,newProfiles,skipped});
  if(apply&&eligible.length) {
    const pwd=process.env.SEED_USER_PASSWORD;
    if(!pwd||pwd.length<12||bcrypt.truncates(pwd)) throw new Error('SEED_USER_PASSWORD không hợp lệ');
    if(pwd===process.env.SEED_ADMIN_PASSWORD) throw new Error('Mật khẩu User Seed phải khác Admin Seed');
    await seedArtisans(admin._id,{fixtures:eligible});
  }
  await backfillArtifactProfiles(Artifact,craftMap,villageMap,{apply});
  if(!apply) console.log('Kiểm tra kết quả rồi chạy npm run seed:profiles -- --apply để lưu.');
}
main().catch(err=>{console.error('Seed hồ sơ thất bại:',err.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
