// DỮ LIỆU MẪU LIÊN HỆ
const contacts = [
  {
    seedKey: "contact-01",
    fullName: "Nguyễn Minh An",
    email: "user@craftroots.test",
    subject: "Hỏi thông tin làng nghề",
    message: "Tôi muốn tìm hiểu thêm thông tin về làng gốm Bát Tràng.",
    status: "PENDING",
  },
  {
    seedKey: "contact-02",
    fullName: "Phạm Thanh Bình",
    email: "guest@craftroots.test",
    subject: "Góp ý giao diện",
    message: "Tôi mong muốn website bổ sung thêm hình ảnh về các làng nghề.",
    status: "PENDING",
  },
  {
    seedKey: "contact-03",
    fullName: "Nguyễn Minh An",
    email: "user@craftroots.test",
    subject: "Góp ý nội dung website",
    message: "Tôi mong muốn tìm hiểu thêm về các nghề thủ công miền Tây.",
    status: "RESOLVED",
    adminReply: "Cảm ơn bạn đã góp ý. CraftRoots sẽ tiếp tục bổ sung nội dung.",
  },
];

module.exports = contacts;
