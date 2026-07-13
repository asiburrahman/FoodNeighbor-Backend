const admin = require("firebase-admin");
require('dotenv').config();

// Initialize Firebase Admin safely — won't crash server if env var is missing
try {
  if (!process.env.FB_SERVICE_KEY) {
    throw new Error('FB_SERVICE_KEY environment variable is not set.');
  }
  const decoded = Buffer.from(process.env.FB_SERVICE_KEY, 'base64').toString('utf-8');
  const serviceAccount = JSON.parse(decoded);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
  console.log('Firebase Admin initialized successfully.');
} catch (err) {
  console.error('Firebase Admin initialization failed:', err.message);
}

const verifyAccessToken = async (req, res, next) => {
  const authHeader = req.headers?.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).send({ message: "Unauthorize Access" });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.decoded = decoded;
    next();
  } catch (error) {
    return res.status(401).send({ message: "Unauthorize Access" });
  }
};

const verifyTokenEmail = (req, res, next) => {
  if (req.params.email !== req.decoded.email) {
    return res.status(403).send({ message: "Forbidden Access" });
  }
  next();
};

module.exports = {
  verifyAccessToken,
  verifyTokenEmail
};
