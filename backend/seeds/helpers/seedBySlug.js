const seedByKey = require("./seedByKey");

// HELPER: SEED DỮ LIỆU THEO SLUG
const seedBySlug = async (Model, data) => {
  return seedByKey(Model, data, "slug");
};

module.exports = seedBySlug;
