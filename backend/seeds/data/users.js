// DỮ LIỆU MẪU TÀI KHOẢN
const users = [
  {
    fullName: "Quản trị viên mẫu",
    email: "admin@craftroots.test",
    role: "ADMIN",
    accountStatus: "ACTIVE",
  },
  {
    fullName: "Nguyễn Minh An",
    email: "user@craftroots.test",
    role: "USER",
    accountStatus: "ACTIVE",
  },
  {
    fullName: "Trần Minh Đức",
    email: "locked@craftroots.test",
    role: "USER",
    accountStatus: "LOCKED",
  },
  {
    fullName: "Lê Hoàng Nam",
    email: "disabled@craftroots.test",
    role: "USER",
    accountStatus: "DISABLED",
  },
];

module.exports = users;
