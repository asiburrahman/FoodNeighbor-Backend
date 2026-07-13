const express = require('express');
require('dns').setServers(['8.8.8.8', '8.8.4.4']); // Force Google DNS to bypass local ISP SRV blocking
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
];

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));

// Handle preflight requests for all routes
app.options('*', cors());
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