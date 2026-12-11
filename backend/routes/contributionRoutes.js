const express = require('express');
const { authenticate, authorize } = require('../middlewares/authMiddleware');
const { createContribution, getMine, getAll, review } = require('../controllers/contributionController');
const upload = require('../middlewares/uploadMiddleware');
const { uploadVillageImage } = require('../controllers/uploadController');
const { rateLimit } = require('express-rate-limit');
const artisanRouter = express.Router();
const adminRouter = express.Router();
artisanRouter.use(authenticate, authorize('ARTISAN'));
adminRouter.use(authenticate, authorize('ADMIN'));
artisanRouter.get('/', getMine);
artisanRouter.post('/', createContribution);
// Không mở quyền API upload ADMIN hiện tại; chỉ thêm endpoint cho nghệ nhân.
artisanRouter.post(
    '/upload',
    rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 60,
        keyGenerator: req => String(req.user._id),
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { success: false, message: 'Bạn đã tải quá nhiều ảnh. Hãy thử lại sau.' }
    }),
    upload,
    // Dùng chung controller Sharp mới (req.file.buffer), không đọc req.file.path.
    uploadVillageImage
);
adminRouter.get('/', getAll);
adminRouter.patch('/:id/review', review);
module.exports = { artisanRouter, adminRouter };
