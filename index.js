const express = require('express');
const cors = require('cors');
const app = express();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const admin = require("firebase-admin");
require('dotenv').config()
const decoded = Buffer.from(process.env.FB_SERVICE_KEY, 'base64').toString('utf-8');
const serviceAccount = JSON.parse(decoded);

// var serviceAccount = require("./firbaseToken.json");

const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json())

// username = coffee-shop
// password= GN68LMBxFsuYP5p



const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.ajsrfci.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;


// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});


//Jwt Verify Token
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const verifyAccessToken = async (req, res, next) => {
  const authHeader = req.headers?.authorization;

  // console.log(authHeader);

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).send({ message: "Unauthorize Access" })
  }

  const token = authHeader.split(' ')[1]

  try {
    const decoded = await admin.auth().verifyIdToken(token)
    // console.log('decoded Token', decoded);
    req.decoded = decoded

    next()
  } catch (error) {
    return res.status(401).send({ message: "Unauthorize Access" })
  }




}

const verifyTokenEmail = (req, res, next) => {



  if (req.params.email !== req.decoded.email) {
    return res.status(403).send({ message: "Forbidden Access" })
  }
  next();
}

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)

    const foodCollection = client.db('foodShare').collection('food')

    // app.get("/availableFood", async (req, res) => {
    //   const { searchParams } = req.query
    //   let query = { foodStatus: "Available" }

    //   if (searchParams) {
    //     query.foodName = { $regex: searchParams, $options: "i" };
    //   }
    //   console.log(searchParams);


    //   const result = await foodCollection.find(query).sort({ date: 1 }).toArray();
    //   res.send(result);
    //   // console.log(result);

    // })

// backend/index.js
app.get("/availableFood", async (req, res) => {
  const { searchParams, sort } = req.query;

  let query = { foodStatus: "Available" };

  if (searchParams) {
    query.foodName = { $regex: searchParams, $options: "i" };
  }

  const sortOrder = sort === "desc" ? -1 : 1; // Newest first if desc

  const result = await foodCollection.find(query).sort({ foodQuantity: sortOrder, date: -1 }).toArray();
  res.send(result);
});







    app.get("/recentTasks", async (req, res) => {
      const result = await foodCollection.find().sort({ foodQuantity: -1 }).limit(8).toArray();
      res.send(result);
    })

    // Get User added food 
    app.get("/myPostedFood/:email", verifyAccessToken, verifyTokenEmail, async (req, res) => {
      const email = req.params.email;
      const query = { email: email };
      const result = await foodCollection.find(query).toArray();
      // console.log(result);

      res.send(result);
    })

    //Get user food Request
    app.get("/requestFood/:email", verifyAccessToken, verifyTokenEmail, async (req, res) => {
      const email = req.params.email;


      const query = { userEmail: email };
      const result = await foodCollection.find(query).toArray();
      //  console.log(result);

      res.send(result);
    })

    // get Food details for every user 
    app.get("/FoodDetails/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await foodCollection.findOne(query);
      // console.log(result);

      res.send(result);
    })


    //get food details for update
    app.get("/taskDetail/:id", async (req, res) => {
      const id = req.params.id;



      const query = { _id: new ObjectId(id) };
      const result = await foodCollection.findOne(query);
      // console.log(result);

      res.send(result);
    })


    // added a task 
    app.post("/task", async (req, res) => {
      const newTask = req.body;
      // console.log(newTask);
      const result = await foodCollection.insertOne(newTask)
      res.send(result)
    })

    // Request a food
    app.put("/post/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const options = { upsert: true };
      const UpdataData = {
        $set: req.body
      }

      const result = await foodCollection.updateOne(query, UpdataData, options)
      // console.log(result);

      res.send(result)
    })


    // update myfood 

    app.patch("/updateTask/:id", async (req, res) => {
      const id = req.params.id;
      console.log(id);

      const query = { _id: new ObjectId(id) };
      const userData = req.body;
      console.log(userData);

      const bidsUser = {
        $set: req.body
      }
      const result = await foodCollection.updateOne(query, bidsUser)
      // console.log(result);

      res.send(result)
      result
    })


    // delete myfood 

    app.delete('/myTask/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await foodCollection.deleteOne(query);
      console.log(result);

      res.send(result)

    })
    // save user data 
    // app.post("/users", async (req, res) => {
    //   const newUser = req.body;
    //   console.log(newUser);
    //   const result = await userCollection.insertOne(newUser)
    //   res.send(result)
    // })
    // // Get user Data
    // app.get("/users", async (req, res) => {
    //   const result = await userCollection.find().toArray();
    //   res.send(result);
    // })

    // // Delete User Data 
    // app.delete('/users/:id', async (req, res) => {
    //   const id = req.params.id;
    //   const query = { _id: new ObjectId(id) };
    //   const result = await userCollection.deleteOne(query);
    //   res.send(result)
    // })



    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    // console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);


app.get('/', (req, res) => {
  res.send('FoodNeighbor backend')
})

app.listen(port, () => {
  console.log("FoodNeighbor server is running on port", port);

})