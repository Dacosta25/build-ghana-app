require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const Admin = require("../models/Admin");

const createAdmin = async () => {
  try {
    await mongoose.connect(
      process.env.MONGO_URI
    );

    const fullName =
      process.env.INITIAL_ADMIN_NAME?.trim();

    const email =
      process.env.INITIAL_ADMIN_EMAIL
        ?.trim()
        .toLowerCase();

    const password =
      process.env.INITIAL_ADMIN_PASSWORD;

    if (!fullName || !email || !password) {
      throw new Error(
        "Initial admin environment variables are missing"
      );
    }

    if (password.length < 12) {
      throw new Error(
        "Initial admin password must contain at least 12 characters"
      );
    }

    const existingAdmin =
      await Admin.findOne({
        email,
      });

    if (existingAdmin) {
      console.log(
        "An admin with this email already exists"
      );

      return;
    }

    const hashedPassword =
      await bcrypt.hash(password, 12);

    const admin = await Admin.create({
      fullName,
      email,
      password: hashedPassword,
      role: "admin",
    });

    console.log(
      `Admin created successfully: ${admin.email}`
    );
  } catch (error) {
    console.error(
      "Create admin error:",
      error.message
    );

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

createAdmin();