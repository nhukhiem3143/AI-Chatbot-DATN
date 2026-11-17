// src/routes/contact.js
const express = require('express');
const router = express.Router();
const sendContactEmail = require('../api/sentEmail'); // Trỏ tới file sentEmail.js của bạn

router.post('/', async (req, res) => {
  try {
    const { name, email, message } = req.body;
    
    if (!name || !email || !message) {
      return res.status(400).json({ success: false, message: 'Vui lòng điền đủ thông tin' });
    }

    // Gọi hàm gửi mail
    await sendContactEmail({ name, email, message });
    
    res.status(200).json({ success: true, message: 'Gửi thành công' });
  } catch (error) {
    console.error('Lỗi gửi mail:', error);
    res.status(500).json({ success: false, message: 'Lỗi server khi gửi mail' });
  }
});

module.exports = router;