const mongoose = require('mongoose');

const PROVIDERS = ['AWS', 'AZURE', 'GCP'];
const RESOURCE_TYPES = ['VM', 'STORAGE', 'DATABASE', 'NETWORK', 'OTHER'];
const STATUSES = ['RUNNING', 'STOPPED'];

const resourceSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Resource name is required'], trim: true, maxlength: 100 },
    provider: { type: String, enum: PROVIDERS, required: true },
    type: { type: String, enum: RESOURCE_TYPES, required: true },
    region: { type: String, trim: true, default: 'unknown', maxlength: 40 },
    monthlyCost: { type: Number, required: true, min: 0 },
    status: { type: String, enum: STATUSES, default: 'RUNNING' },
    tags: { type: [String], default: [] },
    // When the resource was last known to be in use. Used for idle detection.
    lastActiveAt: { type: Date, default: Date.now },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

// Most queries filter by owner, then by project or provider, so index those combinations.
resourceSchema.index({ owner: 1, project: 1 });
resourceSchema.index({ owner: 1, provider: 1 });

resourceSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Resource', resourceSchema);
module.exports.PROVIDERS = PROVIDERS;
module.exports.RESOURCE_TYPES = RESOURCE_TYPES;
module.exports.STATUSES = STATUSES;
