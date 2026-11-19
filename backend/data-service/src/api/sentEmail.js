const nodemailer = require('nodemailer');

// Khởi tạo transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER, 
    pass: process.env.EMAIL_PASS  
  }
});

const sendContactEmail = async (data) => {
  const { name, email, message } = data;

  // ==========================================
  // 1. MẪU EMAIL GỬI CHO CỐ VẤN (ADMIN)
  // ==========================================
  const mailToAdvisor = {
    // Hiển thị tên người gửi là tên sinh viên cho chuyên nghiệp
    from: `"${name} (Qua hệ thống TNUT)" <${process.env.EMAIL_USER}>`, 
    to: process.env.EMAIL_RECEIVER, 
    replyTo: email, // Bấm "Trả lời" sẽ gửi thẳng cho sinh viên
    subject: `[Liên hệ mới] Tin nhắn từ ${name}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background: #2f5bea; padding: 20px; text-align: center;">
          <h2 style="color: #ffffff; margin: 0;">Tin nhắn liên hệ mới</h2>
        </div>
        <div style="padding: 20px; background: #ffffff;">
          <p style="margin: 0 0 10px;"><strong>Họ và tên:</strong> ${name}</p>
          <p style="margin: 0 0 10px;"><strong>Email:</strong> <a href="mailto:${email}">${email}</a></p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="margin: 0 0 10px;"><strong>Nội dung:</strong></p>
          <div style="background: #f8fafc; padding: 15px; border-radius: 6px; border-left: 4px solid #2f5bea; white-space: pre-wrap;">${message}</div>
        </div>
        <div style="background: #f1f5f9; padding: 15px; text-align: center; font-size: 12px; color: #64748b;">
          Email này được gửi tự động từ hệ thống Trợ lý ETALI.
        </div>
      </div>
    `
  };

  // ==========================================
  // 2. MẪU EMAIL TỰ ĐỘNG PHẢN HỒI CHO SINH VIÊN
  // ==========================================
  const mailToStudent = {
    from: `"Trợ lý ETALI" <${process.env.EMAIL_USER}>`,
    to: email, // Gửi về chính email mà sinh viên đã nhập vào form
    subject: `[TNUT] Xác nhận đã nhận tin nhắn liên hệ`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background: #2f5bea; padding: 20px; text-align: center;">
          <h2 style="color: #ffffff; margin: 0;">Đã nhận tin nhắn của bạn</h2>
        </div>
        <div style="padding: 20px; background: #ffffff; color: #334155;">
          <p>Chào <strong>${name}</strong>,</p>
          <p>Cảm ơn bạn đã liên hệ với Trường Đại học Kỹ thuật Công nghiệp.</p>
          <p>Chúng tôi đã nhận được nội dung bạn gửi và sẽ phản hồi lại qua địa chỉ email này trong thời gian sớm nhất.</p>
          <br/>
          <p style="font-size: 13px; color: #64748b; font-style: italic;">Đây là email tự động, vui lòng không trả lời trực tiếp email này.</p>
        </div>
        <div style="background: #f1f5f9; padding: 15px; text-align: center; font-size: 12px; color: #64748b;">
          © TNUT · Hệ thống Cố vấn học tập AI
        </div>
      </div>
    `
  };

  // Gửi cả 2 email cùng một lúc (Promise.all giúp tối ưu tốc độ)
  return Promise.all([
    transporter.sendMail(mailToAdvisor),
    transporter.sendMail(mailToStudent)
  ]);
};

module.exports = sendContactEmail;