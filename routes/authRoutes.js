const nodemailer = require('nodemailer');

module.exports = function(app, otpCollection) {

let transporter = null;
  if (process.env.SMTP_EMAIL && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.SMTP_EMAIL,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  // Generate and send OTP
  app.post("/send-otp", async (req, res) => {
    const { email } = req.body;
    if (!email) {
      return res.status(400).send({ message: "Email is required" });
    }

    // Check if the user is already registered in Firebase
    const admin = require('firebase-admin');
    try {
      await admin.auth().getUserByEmail(email);
      // If the above line succeeds, the user exists! We block them from registering again.
      return res.status(400).send({ message: "An account with this email is already registered." });
    } catch (error) {
      if (error.code !== 'auth/user-not-found') {
        console.error("Firebase auth check error:", error);
        return res.status(500).send({ message: "Error verifying existing user status." });
      }
      // User does not exist (auth/user-not-found), which is perfect for new registrations! Proceed.
    }

    // Generate 6 digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiration = new Date(Date.now() + 5 * 60000); // 5 minutes expiration

    try {
      // Upsert the OTP into MongoDB
      await otpCollection.updateOne(
        { email: email },
        { $set: { otp: otp, expiresAt: expiration } },
        { upsert: true }
      );

      console.log(`[DEV OTP Fallback] OTP for ${email}: ${otp}`);

      // Only attempt to send if SMTP variables are actually configured
      if (process.env.SMTP_EMAIL && process.env.SMTP_PASS) {
        await transporter.sendMail({
          from: `"FoodNeighbor Auth" <${process.env.SMTP_EMAIL}>`,
          to: email,
          subject: "Your Registration OTP Code",
          text: `Your Registration verification code is: ${otp}. It expires in 5 minutes.`,
          html: `<b>Your Registration verification code is: <span style="font-size: 20px">${otp}</span></b><br>It expires in 5 minutes.`
        });
        res.send({ message: "OTP sent successfully via Email." });
      } else {
        // Mock success if they haven't configured SMTP yet
        res.send({ message: "SMTP configuration missing, but OTP generated in backend logs." });
      }

    } catch (error) {
      console.error("Error sending OTP:", error);
      res.status(500).send({ message: "Failed to process OTP." });
    }
  });

  // Verify OTP
  app.post("/verify-otp", async (req, res) => {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).send({ message: "Email and OTP are required" });
    }

    try {
      const record = await otpCollection.findOne({ email: email });

      if (!record) {
        return res.status(404).send({ message: "No OTP record found for this email" });
      }

      if (record.otp !== otp) {
        return res.status(400).send({ message: "Invalid OTP code" });
      }

      if (record.expiresAt < new Date()) {
        return res.status(400).send({ message: "OTP has expired" });
      }

      // If successful, delete the OTP so it can't be reused
      await otpCollection.deleteOne({ email: email });
      res.send({ success: true, message: "OTP Validated Successfully" });

    } catch (error) {
      console.error(error);
      res.status(500).send({ message: "Internal server error" });
    }
  });

};
