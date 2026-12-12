const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 60 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // creates a unique index: no two users with the same email
      lowercase: true,
      trim: true,
    },
    // select: false means queries do not return the password unless asked with .select('+password')
    password: { type: String, required: true, minlength: 8, select: false },
  },
  { timestamps: true } // adds createdAt and updatedAt
);

// Hash the password before saving, only when it is new or has changed.
// An async hook finishes when its promise resolves, so no next() call is needed.
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10); // 10 = salt rounds (cost factor)
});

/** Compares a plain-text password with the stored bcrypt hash. */
userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

// Never leak the password or internal fields when a user is turned into JSON.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
