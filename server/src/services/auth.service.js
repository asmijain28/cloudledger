const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

/** Creates a signed JWT containing only the user's id. */
function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
}

async function register({ name, email, password }) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'Email is already registered');
  }
  const user = await User.create({ name, email, password }); // password hashed by the pre-save hook
  return { user, token: signToken(user._id) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password');
  // Same message whether the email or the password is wrong,
  // so an attacker cannot find out which emails are registered.
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  return { user, token: signToken(user._id) };
}

module.exports = { register, login, signToken };
