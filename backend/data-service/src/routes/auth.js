const express = require('express');
const router = express.Router();
const authService = require('../services/authService');
const { requireAuth } = require('../middleware/authMiddleware');

router.post('/login', async (req, res) => {
    try { res.json({ success: true, ...(await authService.login(req.body.username, req.body.password)) }); }
    catch (err) { res.status(err.status || 500).json({ error: true, message: err.message }); }
});

router.post('/student/login', async (req, res) => {
    try { res.json({ success: true, ...(await authService.studentLogin(req.body.ma_sv, req.body.password)) }); }
    catch (err) { res.status(err.status || 500).json({ error: true, message: err.message }); }
});

router.get('/me', requireAuth, (req, res) => res.json({ success: true, admin: req.admin }));
module.exports = router;