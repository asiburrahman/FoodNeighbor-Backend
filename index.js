const express = require('express');
const dns = require('dns');
// Force Google DNS to bypass local ISP SRV blocking
dns.setServers(['8.8.8.8', '8.8.4.4']);
// Disable Nodemailer's internal Resolver constructor to force fallback to global dns module (which honors setServers)
delete dns.Resolver;
// Disable IPv6 resolution to avoid 21s connection timeout hangs in environments with unrouted IPv6
dns.resolve6 = (hostname, callback) => {
  setImmediate(() => callback(new Error('IPv6 resolution disabled')));
};
const cors = require('cors');
const app = express();
const { MongoClient, ServerApiVersion } = require('mongodb');
require('dotenv').config();

const { verifyAccessToken, verifyTokenEmail } = require('./middleware/auth');
const foodRoutes = require('./routes/foodRoutes');
const authRoutes = require('./routes/authRoutes');

const port = process.env.PORT || 3000;

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'https://foodsharing-ce4a2.web.app',
  'https://foodsharing-ce4a2.firebaseapp.com',
  'https://food-neighbor-frontend.vercel.app',
];

// ✅ Raw CORS headers — runs FIRST on every request including crashes/errors
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  // Handle preflight OPTIONS request immediately
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  next();
});

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.ajsrfci.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    // Connect the client to the server (optional starting in v4.7)
    // await client.connect();
    
    const foodCollection = client.db('foodShare').collection('food');
    const otpCollection = client.db('foodShare').collection('otps');
    const passwordHistoryCollection = client.db('foodShare').collection('passwordHistory');

    // Initialize routes
    foodRoutes(app, foodCollection, verifyAccessToken, verifyTokenEmail);
    authRoutes(app, otpCollection, passwordHistoryCollection);

  } finally {
    // Ensures that the client will close when you finish/error
  }
}
run().catch(console.dir);

app.get('/', (req, res) => {
  res.send('FoodNeighbor backend is running');
});

app.listen(port, () => {
  console.log("FoodNeighbor server is running on port", port);
});

module.exports = app;