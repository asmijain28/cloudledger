const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    monthlyBudget: { type: Number, required: [true, 'Monthly budget is required'], min: 0 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

// A user cannot have two projects with the same name (other users can).
projectSchema.index({ owner: 1, name: 1 }, { unique: true });

projectSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Project', projectSchema);
