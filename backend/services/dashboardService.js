// Dashboard chỉ đọc dữ liệu, không thay đổi các collection hiện có.
const Region = require("../models/Region");
const Village = require("../models/Village");
const Craft = require("../models/Craft");
const Artifact = require("../models/Artifact");
const User = require("../models/User");
const Contact = require("../models/Contact");
const Contribution = require("../models/Contribution");

const live = { isDeleted: false };
// Artifact Controller hiện dùng $ne: true để loại bản ghi bị xóa mềm.
const liveArtifact = { isDeleted: { $ne: true } };
const RECENT_LIMIT = 6;

const sumIf = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });
const hasText = (value) => ({
  $ne: [{ $trim: { input: { $ifNull: [value, ""] } } }, ""],
});
const hasImageArray = (field) => ({
  $anyElementTrue: [{
    $map: {
      input: { $ifNull: [field, []] },
      as: "url",
      in: hasText("$$url"),
    },
  }],
});

// Tổng số và số bật công khai dựa trên cờ isPublished của từng bản ghi.
const summarizeHeritage = async (Model, filter, imageCondition) => {
  const group = {
    _id: null,
    total: { $sum: 1 },
    published: sumIf({ $eq: ["$isPublished", true] }),
  };
  if (imageCondition) group.withImage = sumIf(imageCondition);
  const [row] = await Model.aggregate([{ $match: filter }, { $group: group }]);
  const total = row?.total ?? 0;
  const published = row?.published ?? 0;
  return {
    total,
    published,
    hidden: total - published,
    ...(imageCondition ? { withImage: row?.withImage ?? 0 } : {}),
  };
};

// Giữ cùng cách đếm tài khoản như ManageUsers, thêm DISABLED cho biểu đồ.
const getCommunity = async () => {
  const [row] = await User.aggregate([
    { $group: {
      _id: null,
      totalAccounts: { $sum: 1 },
      activeAccounts: sumIf({ $eq: ["$accountStatus", "ACTIVE"] }),
      artisanAccounts: sumIf({ $eq: ["$role", "ARTISAN"] }),
      lockedAccounts: sumIf({ $eq: ["$accountStatus", "LOCKED"] }),
      disabledAccounts: sumIf({ $eq: ["$accountStatus", "DISABLED"] }),
      pendingApplications: sumIf({ $in: ["$artisanApplication.status", ["PENDING", "SUPPLEMENTED"]] }),
    } },
  ]);
  const { totalAccounts = 0, activeAccounts = 0, artisanAccounts = 0,
    lockedAccounts = 0, disabledAccounts = 0, pendingApplications = 0 } = row ?? {};
  return { totalAccounts, activeAccounts, artisanAccounts, lockedAccounts,
    disabledAccounts, pendingApplications };
};

// Bao gồm cả vùng chưa có làng nghề. Nhóm riêng liên kết vùng không hợp lệ.
const getVillagesByRegion = async () => {
  const [regions, counts] = await Promise.all([
    Region.find(live).select("name").lean(),
    Village.aggregate([
      { $match: live },
      { $group: { _id: "$regionId", count: { $sum: 1 } } },
    ]),
  ]);
  const countsById = new Map(counts.map((row) => [String(row._id), row.count]));
  const result = regions.map((region) => {
    const regionId = String(region._id);
    const count = countsById.get(regionId) ?? 0;
    countsById.delete(regionId);
    return { regionId, name: region.name, count };
  });
  result.sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const unassigned = [...countsById.values()].reduce((sum, count) => sum + count, 0);
  if (unassigned) result.push({ regionId: null, name: "Vùng chưa xác định", count: unassigned });
  return result;
};

// Chỉ sử dụng các mốc thời gian thực sự tồn tại; đây không phải AuditLog.
const activitySources = [
  { model: User, filter: {}, date: "createdAt", type: "USER_CREATED", title: "Tài khoản được tạo", label: "fullName" },
  { model: User, filter: { "artisanApplication.status": { $in: ["APPROVED", "REJECTED"] } }, date: "artisanApplication.reviewedAt", type: "APPLICATION_REVIEWED", title: "Đơn nghệ nhân được xét duyệt", label: "fullName" },
  { model: Contact, filter: {}, date: "createdAt", type: "CONTACT_CREATED", title: "Liên hệ được tiếp nhận" },
  { model: Contact, filter: { status: "RESOLVED" }, date: "resolvedAt", type: "CONTACT_RESOLVED", title: "Liên hệ được phản hồi" },
  { model: Contribution, filter: {}, date: "createdAt", type: "CONTRIBUTION_CREATED", title: "Đóng góp được gửi" },
  { model: Contribution, filter: { status: { $in: ["APPROVED", "REJECTED"] } }, date: "reviewedAt", type: "CONTRIBUTION_REVIEWED", title: "Đóng góp được xét duyệt" },
  { model: Craft, filter: live, date: "createdAt", type: "CRAFT_CREATED", title: "Nghề thủ công được tạo", label: "name" },
  { model: Artifact, filter: liveArtifact, date: "createdAt", type: "ARTIFACT_CREATED", title: "Hiện vật được tạo", label: "name" },
];

const getRecentActivities = async () => {
  const results = await Promise.all(activitySources.map(async (source) => {
    const rows = await source.model.find({
      ...source.filter,
      [source.date]: { $type: "date" },
    }).select([source.date, source.label].filter(Boolean).join(" "))
      .sort({ [source.date]: -1, _id: -1 }).limit(RECENT_LIMIT).lean();
    return rows.map((row) => ({
      id: `${source.type}:${row._id}`,
      type: source.type,
      title: source.title,
      label: source.label ? row[source.label] ?? "" : "",
      occurredAt: source.date.split(".").reduce((value, key) => value?.[key], row),
    }));
  }));
  return results.flat().sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt)
    || a.id.localeCompare(b.id)).slice(0, RECENT_LIMIT);
};

const getDashboardOverview = async () => {
  const [regions, villages, crafts, artifacts, community, pendingContacts,
    pendingContributions, villagesByRegion, recentActivities] = await Promise.all([
    summarizeHeritage(Region, live),
    summarizeHeritage(Village, live, hasText("$mainImage")),
    summarizeHeritage(Craft, live, hasImageArray("$images")),
    summarizeHeritage(Artifact, liveArtifact, hasImageArray("$images")),
    getCommunity(),
    Contact.countDocuments({ status: "PENDING" }),
    Contribution.countDocuments({ status: "PENDING" }),
    getVillagesByRegion(),
    getRecentActivities(),
  ]);
  const { pendingApplications, ...accountStats } = community;
  const byType = { villages: { total: villages.total, withImage: villages.withImage },
    crafts: { total: crafts.total, withImage: crafts.withImage },
    artifacts: { total: artifacts.total, withImage: artifacts.withImage } };
  const total = Object.values(byType).reduce((sum, row) => sum + row.total, 0);
  const withImage = Object.values(byType).reduce((sum, row) => sum + row.withImage, 0);
  return {
    heritage: { regions, villages, crafts, artifacts },
    community: accountStats,
    pendingTasks: { applications: pendingApplications, contacts: pendingContacts, contributions: pendingContributions },
    charts: { villagesByRegion },
    dataQuality: { total, withImage, missingImage: total - withImage,
      imageCoveragePercent: total ? Math.round(withImage / total * 1000) / 10 : null, byType },
    recentActivities,
    generatedAt: new Date().toISOString(),
  };
};

module.exports = { getDashboardOverview };
