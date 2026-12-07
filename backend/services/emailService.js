//Xây dựng và gửi email
const transporter = require("../config/mail");

//1. Hàm gửi email dùng chung
const sendEmail = async ({ to, subject, text, html }) => {
  const info = await transporter.sendMail({
    from: {
      name: process.env.MAIL_FROM || "CraftRoots",
      address: process.env.SMTP_USER,
    },
    to,
    subject,
    text,
    html,
  });
  return info;
};
//2. Gửi email đặt lại mật khẩu
const sendResetPasswordEmail = async ({ to, resetUrl, expiresMinutes }) => {
  return await sendEmail({
    to,

    subject: "[CraftRoots] Yêu cầu đặt lại mật khẩu",

    text: `
      Bạn đã yêu cầu đặt lại mật khẩu CraftRoots.

      Truy cập đường dẫn sau:
      ${resetUrl}

      Đường dẫn có hiệu lực trong ${expiresMinutes} phút.

      Nếu bạn không thực hiện yêu cầu này,
      vui lòng bỏ qua email.
    `,

    html: `
      <div style="
        background: #faf6f1;
        padding: 32px 16px;
        font-family: Arial, sans-serif;
        color: #261810;
      ">
        <div style="
          max-width: 560px;
          margin: auto;
          background: #ffffff;
          border-radius: 12px;
          overflow: hidden;
          border: 1px solid #e7dcd1;
        ">

          <div style="
            background: #382419;
            padding: 24px;
            text-align: center;
          ">
            <h1 style="color: #f6d365; margin: 0;">
              CraftRoots
            </h1>

            <p style="color: #e5d3c5;">
              Gìn giữ và lan tỏa di sản thủ công Việt Nam
            </p>
          </div>

          <div style="padding: 28px; line-height: 1.7;">
            <h2>Đặt lại mật khẩu</h2>

            <p>Xin chào,</p>

            <p>
              Chúng tôi đã nhận được yêu cầu đặt lại
              mật khẩu cho tài khoản CraftRoots của bạn.
            </p>

            <p>
              Vui lòng nhấn vào nút bên dưới
              để tạo mật khẩu mới.
            </p>

            <div style="
              text-align: center;
              margin: 28px 0;
            ">
              <a href="${resetUrl}" style="
                display: inline-block;
                background: #a84b2b;
                color: #ffffff;
                padding: 14px 24px;
                text-decoration: none;
                border-radius: 8px;
                font-weight: bold;
              ">
                Đặt lại mật khẩu
              </a>
            </div>

            <p>
              Đường dẫn có hiệu lực trong
              <strong>${expiresMinutes} phút</strong>.
            </p>

            <p style="color: #6e5747; font-size: 13px;">
              Nếu bạn không thực hiện yêu cầu này,
              vui lòng bỏ qua email.
            </p>
          </div>

          <div style="
            padding: 18px;
            background: #faf6f1;
            text-align: center;
            font-size: 12px;
            color: #6e5747;
          ">
            CraftRoots — Hệ thống hỗ trợ tài khoản
          </div>

        </div>
      </div>
    `,
  });
};

// 3. Gửi email phản hồi liên hệ
const sendContactReplyEmail = async ({ to, fullName, subject, adminReply }) => {
  return await sendEmail({
    to,
    subject: "[CraftRoots] Phản hồi liên hệ",
    text: `Xin chào ${fullName},

Cảm ơn bạn đã gửi liên hệ đến CraftRoots.

Tiêu đề liên hệ: ${subject || "Không có tiêu đề"}

Nội dung phản hồi:
${adminReply}

Trân trọng,
Đội ngũ CraftRoots`,
  });
};

module.exports = {
  sendEmail,
  sendResetPasswordEmail,
  sendContactReplyEmail,
};
