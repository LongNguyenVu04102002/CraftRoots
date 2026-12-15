const { schemaFields } = require("../utils/heritageTranslations");
const mongoose = require('mongoose');
const { Schema } = mongoose;
const artifactSchema = new Schema({
    translations: { en: schemaFields("Artifact") },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 200 },
    craftId: { type: Schema.Types.ObjectId, ref: 'Craft', required: true, index: true },
    villageId: { type: Schema.Types.ObjectId, ref: 'Village', default: null },
    artisanName: { type: String, trim: true, default: '', maxlength: 150 },
    period: { type: String, trim: true, default: '', maxlength: 150 },
    dimensions: { type: String, trim: true, default: '', maxlength: 150 },
    materials: [{ type: String, trim: true, maxlength: 200 }],
    description: { type: String, trim: true, default: '', maxlength: 20000 },
    culturalMeaning: { type: String, trim: true, default: '', maxlength: 20000 },
    technique: { type: String, trim: true, default: '', maxlength: 20000 },
    images: [{ type: String, trim: true, maxlength: 2048 }],
    sourceReferences: [{ type: String, trim: true, maxlength: 2048 }],
    isPublished: { type: Boolean, default: false, index: true },
    isDeleted: { type: Boolean, default: false, index: true },
}, { timestamps: true, collection: 'artifacts' });
artifactSchema.index({ isDeleted: 1, isPublished: 1, createdAt: -1 });
module.exports = mongoose.models.Artifact || mongoose.model('Artifact', artifactSchema);
