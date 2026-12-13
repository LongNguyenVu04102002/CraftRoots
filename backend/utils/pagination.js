// Kiểm tra và chuẩn hóa tham số phân trang
const parsePagination = (
  query = {},
  {
    defaultLimit = 10,
    maxLimit = 20,
    maxPage = 10000,
    maxSkip = 100000,
  } = {},
) => {
  const rawPage = query.page ?? "1";
  const rawLimit = query.limit ?? String(defaultLimit);

  const isPositiveInteger = (value) =>
    typeof value === "string" && /^[1-9]\d*$/.test(value);

  if (!isPositiveInteger(rawPage) || !isPositiveInteger(rawLimit)) {
    return null;
  }

  const page = Number(rawPage);
  const limit = Number(rawLimit);

  if (
    !Number.isSafeInteger(page) ||
    !Number.isSafeInteger(limit) ||
    page > maxPage ||
    limit > maxLimit
  ) {
    return null;
  }

  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip) || skip > maxSkip) {
    return null;
  }

  return { page, limit, skip };
};

module.exports = { parsePagination };
