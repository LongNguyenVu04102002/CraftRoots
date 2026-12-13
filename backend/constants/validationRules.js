// CÁC QUY TẮC VALIDATION DÙNG CHUNG

const VALIDATION_RULES = Object.freeze({
  // I. Họ tên và tên hiển thị
  NAME_MIN_LENGTH: 2,
  NAME_MAX_LENGTH: 50,
  NAME_REGEX: /^[\p{L}\p{M}\s.'-]+$/u,

  // II. Giới thiệu và tiểu sử nghệ nhân
  INTRODUCTION_MIN_LENGTH: 20,
  INTRODUCTION_MAX_LENGTH: 1000,

  // III. Số năm kinh nghiệm
  EXPERIENCE_MIN: 0,
  EXPERIENCE_MAX: 80,

  // IV. Minh chứng đăng ký nghệ nhân
  EVIDENCE_MAX_COUNT: 5,
  EVIDENCE_URL_MAX_LENGTH: 500,

  // V. Ghi chú của Admin
  REVIEW_NOTE_MAX_LENGTH: 500,
  GRANT_NOTE_MAX_LENGTH: 500,

  // VI. Thành tựu nghệ nhân
  ACHIEVEMENT_MAX_LENGTH: 300,
});

module.exports = VALIDATION_RULES;
