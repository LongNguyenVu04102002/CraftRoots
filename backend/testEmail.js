require("dotenv").config();

const transporter = require("./config/mail");

const { sendEmail } = require("./services/emailService");

const testEmail = async () => {
  try {
    //1. Kiểm tra kết nối SMTP
    await transporter.verify();

    console.log("Kết nối SMTP thành công");

    //2. Gửi email thử nghiệm
    const info = await sendEmail({
      to: process.env.SMTP_USER,

      subject: "[CraftRoots] Kiểm thử email",

      text: "Email Service hoạt động thành công.",

      html: `
        <h2>CraftRoots</h2>
        <p>Email Service hoạt động thành công.</p>
      `,
    });

    console.log("Gửi email thành công");

    console.log("Message ID:", info.messageId);
  } catch (error) {
    console.error("Lỗi gửi email:", error.message);
  }
};

testEmail();
