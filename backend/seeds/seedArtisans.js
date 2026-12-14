const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const Artisan = require('../models/Artisan');
const Craft = require('../models/Craft');
const Village = require('../models/Village');
const seedByKey = require('./helpers/seedByKey');
const { loadSlugMap, getRequiredId } = require('./helpers/loadSlugMap');
const defaultFixtures = require('./data/artisans');

module.exports = async function seedArtisans(adminId, { fixtures = defaultFixtures } = {}) {
  if (mongoose.connection.name !== 'craftroots_demo') throw new Error('Chỉ seed nghệ nhân vào craftroots_demo');
  const password = process.env.SEED_USER_PASSWORD;
  if (!password || password.length < 12 || bcrypt.truncates(password)) throw new Error('SEED_USER_PASSWORD không hợp lệ');
  const now = new Date();
  const past = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const deadline = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const note = 'Dữ liệu nghệ nhân hư cấu phục vụ demo CraftRoots';
  const roleOf = (f) => f.status === 'SUSPENDED' ? 'USER' : 'ARTISAN';
  const [craftMap, villageMap] = await Promise.all([
    loadSlugMap(Craft, { isDeleted: false }), loadSlugMap(Village, { isDeleted: false }),
  ]);
  // Kiểm tra tham chiếu trước khi ghi tài khoản.
  const relations = new Map(fixtures.map(f => [f.email, {
    craftIds: f.craftSlug ? [getRequiredId(craftMap, f.craftSlug, 'Craft')] : [],
    villageIds: f.villageSlug ? [getRequiredId(villageMap, f.villageSlug, 'Village')] : [],
  }]));
  await seedByKey(User, fixtures, 'email', async f => ({
    email: f.email, fullName: f.fullName, role: roleOf(f), accountStatus: 'ACTIVE',
    passwordHash: await bcrypt.hash(password, 12),
    artisanAccess: { source: 'ADMIN_DIRECT', grantedAt: past, grantedBy: adminId, grantNote: note },
    ...(f.status === 'SUSPENDED' ? { artisanRevokedAt: now } : {}),
  }));
  const accounts = await User.find({ email: { $in: fixtures.map(f => f.email) } })
    .select('email fullName role accountStatus artisanAccess artisanRevokedAt').lean();
  const accountMap = new Map(accounts.map(u => [u.email, u]));
  const profiles = [];
  for (const f of fixtures) {
    const u = accountMap.get(f.email);
    // Không chiếm tài khoản trùng email hoặc tái tạo hồ sơ cho tài khoản đã đổi quyền.
    if (!u || u.role !== roleOf(f) || u.accountStatus !== 'ACTIVE' || u.artisanAccess?.grantNote !== note) {
      console.warn(`Bỏ qua seed hồ sơ ${f.email}: tài khoản không còn khớp dữ liệu demo`);
      continue;
    }
    const verified = f.status === 'VERIFIED' || f.status === 'SUSPENDED';
    const reviewed = verified || ['REJECTED', 'CHANGES_REQUESTED'].includes(f.status);
    profiles.push({
      userId: u._id, displayName: u.fullName, bio: f.bio, experienceYears: f.years,
      evidenceUrls: [], ...relations.get(f.email), verificationStatus: f.status,
      submittedAt: f.status === 'DRAFT' ? null : past,
      reviewedAt: reviewed ? past : null, reviewedBy: reviewed ? adminId : null,
      verifiedAt: verified ? past : null, verifiedBy: verified ? adminId : null,
      ...(f.status === 'CHANGES_REQUESTED' ? { reviewNote: 'Demo: vui lòng mô tả rõ hơn kinh nghiệm làm nghề.', correctionDeadline: deadline } : {}),
      ...(f.status === 'REJECTED' ? { reviewNote: 'Demo: hồ sơ chưa đáp ứng yêu cầu xác minh.' } : {}),
      ...(f.pending ? { pendingChanges: { status: 'PENDING', submittedAt: now, bio: `${f.bio} Bổ sung nội dung về giá trị mỹ thuật địa phương.`, experienceYears: f.years + 1, evidenceUrls: [] } } : {}),
    });
  }
  // Chỉ insert hồ sơ chưa tồn tại; lần chạy lại giữ nguyên kết quả xét duyệt.
  await seedByKey(Artisan, profiles, 'userId');
};
