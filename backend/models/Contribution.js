const mongoose = require('mongoose');
const { Schema } = mongoose;
// Payload được kiểm tra theo từng loại ở Controller, không nhận metadata từ client.
const schema = new Schema({
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['CRAFT', 'ARTIFACT', 'VILLAGE'], required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING', index: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: '', maxlength: 1000 },
    targetId: { type: Schema.Types.ObjectId, default: null },
}, { timestamps: true, collection: 'contributions' });
schema.index({ submittedBy: 1, createdAt: -1 });
schema.index({ status: 1, createdAt: -1 });
module.exports = mongoose.models.Contribution || mongoose.model('Contribution', schema);
