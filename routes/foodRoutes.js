const { ObjectId } = require('mongodb');

module.exports = function(app, foodCollection, verifyAccessToken, verifyTokenEmail) {

  // GET available food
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

  // GET recent tasks/food
  app.get("/recentTasks", async (req, res) => {
    const result = await foodCollection.find().sort({ foodQuantity: -1 }).limit(8).toArray();
    res.send(result);
  });

  // GET User added food 
  app.get("/myPostedFood/:email", verifyAccessToken, verifyTokenEmail, async (req, res) => {
    const email = req.params.email;
    const query = { email: email };
    const result = await foodCollection.find(query).toArray();
    res.send(result);
  });

  // GET user food Request
  app.get("/requestFood/:email", verifyAccessToken, verifyTokenEmail, async (req, res) => {
    const email = req.params.email;
    const query = { userEmail: email };
    const result = await foodCollection.find(query).toArray();
    res.send(result);
  });

  // GET Food details for every user 
  app.get("/FoodDetails/:id", async (req, res) => {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const result = await foodCollection.findOne(query);
    res.send(result);
  });

  // GET food details for update
  app.get("/taskDetail/:id", async (req, res) => {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const result = await foodCollection.findOne(query);
    res.send(result);
  });

  // POST newly added task/food 
  app.post("/task", async (req, res) => {
    const newTask = req.body;
    const result = await foodCollection.insertOne(newTask);
    res.send(result);
  });

  // PUT request a food modification
  app.put("/post/:id", async (req, res) => {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const options = { upsert: true };
    const UpdataData = {
      $set: req.body
    };

    const result = await foodCollection.updateOne(query, UpdataData, options);
    res.send(result);
  });

  // PATCH update myfood 
  app.patch("/updateTask/:id", async (req, res) => {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const bidsUser = {
      $set: req.body
    };
    const result = await foodCollection.updateOne(query, bidsUser);
    res.send(result);
  });

  // DELETE myfood 
  app.delete('/myTask/:id', async (req, res) => {
    const id = req.params.id;
    const query = { _id: new ObjectId(id) };
    const result = await foodCollection.deleteOne(query);
    res.send(result);
  });

};
