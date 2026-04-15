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
    const result = await foodCollection.find({ foodStatus: "Available" }).sort({ foodQuantity: -1 }).limit(8).toArray();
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
    // Ensure quantity is a number
    if (newTask.foodQuantity) {
      newTask.foodQuantity = parseInt(newTask.foodQuantity, 10);
    }
    const result = await foodCollection.insertOne(newTask);
    res.send(result);
  });

  // PUT request a food modification
  app.put("/post/:id", async (req, res) => {
    try {
      const id = req.params.id;
      const foodId = new ObjectId(id);
      const requestData = req.body;

      const originalFood = await foodCollection.findOne({ _id: foodId });
      if (!originalFood) {
        return res.status(404).send({ message: "Food not found", modifiedCount: 0 });
      }

      const reqQty = parseInt(requestData.foodQuantity, 10) || 0;
      const availQty = parseInt(originalFood.foodQuantity, 10) || 0;

      const remainingQty = availQty - reqQty;

      if (remainingQty < 0) {
        return res.status(400).send({ modifiedCount: 0, message: 'Request exceeds available quantity' });
      }

      if (remainingQty > 0) {
        // Update the original food's quantity
        await foodCollection.updateOne(
          { _id: foodId },
          { $set: { foodQuantity: remainingQty } }
        );

        // Create a NEW request document for the requester
        const { _id, ...foodData } = originalFood; // exclude original _id
        const newRequest = {
          ...foodData,
          originalFoodId: id,
          foodQuantity: reqQty,
          foodStatus: "Requested",
          userEmail: requestData.userEmail,
          foodRequestDate: requestData.foodRequestDate,
          foodNotes: requestData.foodNotes || originalFood.foodNotes
        };
        const result = await foodCollection.insertOne(newRequest);
        res.send({ modifiedCount: 1, insertedId: result.insertedId });
      } else {
        // Requested exactly the available amount, update original document
        const { _id, ...updateFields } = requestData;
        const finalUpdate = {
          $set: {
            ...updateFields,
            foodQuantity: reqQty,
            foodStatus: "Requested"
          }
        };
        const result = await foodCollection.updateOne({ _id: foodId }, finalUpdate);
        res.send(result);
      }
    } catch (error) {
      console.error(error);
      res.status(500).send({ message: "Internal server error" });
    }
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
