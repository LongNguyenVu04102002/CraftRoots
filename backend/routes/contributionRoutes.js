const express = require('express');
const { authenticate, authorize } = require('../middlewares/authMiddleware');
const { createContribution, getMine, getAll, review } = require('../controllers/contributionController');
const upload = require('../middlewares/uploadMiddleware');
const { uploadVillageImage } = require('../controllers/uploadController');
const { rateLimit } = require('express-rate-limit');
const fs = require('fs/promises');
const sharp = require('sharp');
const artisanRouter = express.Router();
const adminRouter = express.Router();
artisanRouter.use(authenticate, authorize('ARTISAN'));
adminRouter.use(authenticate, authorize('ADMIN'));
artisanRouter.get('/', getMine);
artisanRouter.post('/', createContribution);
// Không mở quyền API upload ADMIN hiện tại; chỉ thêm endpoint cho nghệ nhân.
artisanRouter.post('/upload', rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, keyGenerator: req => String(req.user._id), message: { success: false, message: 'Bạn đã tải quá nhiều ảnh. Hãy thử lại sau.' } }), upload, async (req, res) => {
    if (!req.file) return res.status(400).json({ success: false, message: 'Vui lòng chọn ảnh.' });
    try {
        const meta = await sharp(req.file.path, { limitInputPixels: 25000000 }).metadata();
        if (!['jpeg', 'png', 'webp', 'gif'].includes(meta.format) || !meta.width || !meta.height || meta.width * meta.height > 25000000) throw new Error('Invalid image');
    } catch (e) {
        await fs.unlink(req.file.path).catch(() => {});
        return res.status(400).json({ success: false, message: 'Ảnh không hợp lệ hoặc kích thước quá lớn.' });
    }
    return uploadVillageImage(req, res);
});
adminRouter.get('/', getAll);
adminRouter.patch('/:id/review', review);
module.exports = { artisanRouter, adminRouter };
