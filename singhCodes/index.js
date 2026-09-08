// import "dotenv/config";
// import mongoose from "mongoose";
// import { loadEnv } from "./config/env.js";
// import { createMongoStores } from "./repositories/mongo/mongoStores.js";
// import { createEnqueuePipelineFn } from "./queue.js";
// import { createApp } from "./app.js";


// async function main() {
//   const env = loadEnv();

//   console.log(`Connecting to MongoDB at ${env.mongodbUri} ...`);
//   await mongoose.connect(env.mongodbUri);
//   console.log("MongoDB connected.");

//   const stores = createMongoStores();
//   const enqueuePipeline = createEnqueuePipelineFn(env);
//   const app = createApp({ env, stores, enqueuePipeline });

//   app.listen(env.port, () => {
//     console.log(`CodeOrbit API listening on http://localhost:${env.port}`);
//   });
// }
// console.log("hello world ");

// main().catch((err) => {
//   console.error("Fatal startup error:", err);
//   process.exit(1);
// });


const users = [
  {
    name: "John",
    password: "pass123",
    age: 30,
    designation: "Software Engineer",
    address: {
      street: "123 Main St",
      city: "New York",
      state: "NY",
      zip: "10001",
    },
  },
  {
    name: "Jane",
    password: "pass456",
    age: 25,
    designation: "Data Scientist",
    address: {
      street: "456 Oak Ave",
      city: "Los Angeles",
      state: "CA",
      zip: "90210",
    },
  },
  {
    name: "Mike",
    password: "pass789",
    age: 35,
    designation: "Product Manager",
    address: {
      street: "789 Pine Rd",
      city: "Chicago",
      state: "IL",
      zip: "60601",
    },
  },
];

function login() {
  const username = document.getElementById("user").value.trim();
  const password = document.getElementById("pass").value;
  const message = document.getElementById("message");

  const user = users.find((item) => item.name === username);

  if (!user) {
    message.textContent = "User not found";
    return;
  }

  if (user.password !== password) {
    message.textContent = "Incorrect password";
    return;
  }

  message.textContent = `Login successful for ${user.name}`;
  alert(`Welcome, ${user.name}!`);
  console.log("User logged in:", user);
}
