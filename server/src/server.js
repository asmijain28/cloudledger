require('dotenv').config({ quiet: true });

// Validate JWT_SECRET before starting the server.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is not set or is shorter than 32 characters. Refusing to start.');
  process.exit(1);
}
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

// Connect to the database first; only start accepting requests once it is ready.
connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
