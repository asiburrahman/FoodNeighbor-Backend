const nodemailer = require('nodemailer');
const bcrypt = require('bcrypt');
const admin = require('firebase-admin');

module.exports = function (app, otpCollection, passwordHistoryCollection) {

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

  // Helper to normalize email
  const normalizeEmail = (e) => e ? e.trim().toLowerCase() : '';

  // Generate and send OTP
  app.post("/send-otp", async (req, res) => {
    let { email } = req.body;
    email = normalizeEmail(email);

    if (!email) {
      return res.status(400).send({ message: "Email is required" });
    }

    try {
      await admin.auth().getUserByEmail(email);
      return res.status(400).send({ message: "An account with this email is already registered." });
    } catch (error) {
      if (error.code !== 'auth/user-not-found') {
        return res.status(500).send({ message: "Error verifying existing user status." });
      }
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiration = new Date(Date.now() + 5 * 60000);

    try {
      await otpCollection.updateOne(
        { email: email },
        { $set: { otp: otp, expiresAt: expiration } },
        { upsert: true }
      );

      console.log(`[DEV OTP Fallback] OTP for ${email}: ${otp}`);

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
        res.send({ message: "SMTP configuration missing, but OTP generated in backend logs." });
      }
    } catch (error) {
      res.status(500).send({ message: "Failed to process OTP." });
    }
  });

  // Verify OTP
  app.post("/verify-otp", async (req, res) => {
    let { email, otp, persist } = req.body;
    email = normalizeEmail(email);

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

      if (!persist) {
        await otpCollection.deleteOne({ email: email });
      }

      res.send({ success: true, message: "OTP Validated Successfully" });

    } catch (error) {
      res.status(500).send({ message: "Internal server error" });
    }
  });

  // POST: Send OTP for Password Reset
  app.post("/send-otp-reset", async (req, res) => {
    let { email } = req.body;
    email = normalizeEmail(email);

    if (!email) {
      return res.status(400).send({ message: "Email is required" });
    }

    try {
      await admin.auth().getUserByEmail(email);
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        return res.status(404).send({ message: "No account found with this email." });
      }
      return res.status(500).send({ message: "Error verifying user." });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiration = new Date(Date.now() + 5 * 60000);

    try {
      await otpCollection.updateOne(
        { email: email },
        { $set: { otp: otp, expiresAt: expiration } },
        { upsert: true }
      );

      console.log(`[DEV OTP Reset Fallback] OTP for ${email}: ${otp}`);

      if (process.env.SMTP_EMAIL && process.env.SMTP_PASS) {
        await transporter.sendMail({
          from: `"FoodNeighbor Auth" <${process.env.SMTP_EMAIL}>`,
          to: email,
          subject: "Your Password Reset OTP Code",
          text: `Your Password Reset verification code is: ${otp}. It expires in 5 minutes.`,
          html: `<b>Your Password Reset verification code is: <span style="font-size: 20px">${otp}</span></b><br>It expires in 5 minutes.`
        });
        res.send({ message: "OTP sent successfully via Email." });
      } else {
        res.send({ message: "SMTP configuration missing, but OTP generated in backend logs." });
      }
    } catch (error) {
      res.status(500).send({ message: "Failed to process OTP." });
    }
  });

  // POST: Reset Password with OTP and History Check
  app.post("/reset-password", async (req, res) => {
    let { email, otp, newPassword } = req.body;
    email = normalizeEmail(email);

    console.log(`[DEBUG] Reset attempt for: ${email}`);

    if (!email || !otp || !newPassword) {
      return res.status(400).send({ message: "Email, OTP, and New Password are required" });
    }

    try {
      // 1. Verify OTP
      const record = await otpCollection.findOne({ email: email });
      if (!record) {
        console.log("[DEBUG] No OTP record found in DB");
        return res.status(400).send({ message: "Verification record not found. Please request a new OTP." });
      }
      if (record.otp !== otp) {
        console.log(`[DEBUG] OTP mismatch: expected ${record.otp}, got ${otp}`);
        return res.status(400).send({ message: "Incorrect OTP code." });
      }
      if (record.expiresAt < new Date()) {
        console.log("[DEBUG] OTP expired");
        return res.status(400).send({ message: "The OTP has expired. Please request a new one." });
      }

      // 2. Password History Check
      const history = await passwordHistoryCollection.find({ email }).sort({ timestamp: -1 }).limit(3).toArray();
      for (const entry of history) {
        const match = await bcrypt.compare(newPassword, entry.hashedPassword);
        if (match) {
          return res.status(400).send({ message: "You cannot reuse any of your last 3 passwords." });
        }
      }

      // 3. Update Firebase Password
      const firebaseUser = await admin.auth().getUserByEmail(email);
      await admin.auth().updateUser(firebaseUser.uid, { password: newPassword });

      // 4. Save to History
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await passwordHistoryCollection.insertOne({
        email,
        hashedPassword,
        timestamp: new Date()
      });

      // 5. Cleanup
      await otpCollection.deleteOne({ email: email });

      res.send({ success: true, message: "Password reset successful!" });

    } catch (error) {
      console.error("Error resetting password:", error);
      res.status(500).send({ message: error.message || "Failed to reset password." });
    }
  });

};
