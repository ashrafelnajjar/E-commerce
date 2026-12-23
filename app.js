require("dotenv").config();
const express = require("express");
const createClient = require("redis");
const morgan = require("morgan");
const cors = require("cors");
const connectDB = require("./src/config/db");

const notfound = require("./src/middlewares/notfound");
const errorhandler = require("./src/middlewares/error");
const rateLimiter = require("./src/middlewares/ratelimiter");
const routerauth = require("./src/routers/auth");

const routerpaymob = require("./src/routers/paymob");
const routerproduct = require("./src/routers/product");
const routercart = require("./src/routers/cart");
const routerorder = require("./src/routers/order");
const routercategory = require("./src/routers/category");
const routerupload = require("./src/routers/upload");
const routerCron =  require("./src/routers/cron")
const app = express();
app.use(express.json());
app.use(
  "/api",
  rateLimiter({
    windowMs: 60 * 1000,
    limit: 50,
    prefix: "rl:global:",
  }),
);
app.use(
  "/api/v1/auth",
  rateLimiter({
    windowMs: 2 * 60 * 1000,
    limit: 5,
    prefix: "rl:login:",
    skipSuccessfulRequests: true,
  }),
  routerauth,
);
app.use("/cron", routerCron)
app.use("/api/v1/order", routerorder);
app.use("/api/v1/product", routerproduct);
app.use("/api/v1/cart", routercart);
app.use("/api/v1/category", routercategory);
app.use("/api/v1/upload", routerupload);
app.use("/api/v1/payments", routerpaymob);
app.get("/payment-result", (req, res) => {
  const ok = req.query.success === "true";
  res
    .type("html")
    .send(
      `<meta charset="utf-8"><h2>${
        ok ? "✅payment successful" : "❌payment failed"
      }</h2>`,
    );
});

app.use("/", (req, res) => {
  res.status(200).json({ message: "success" });
});

app.use(notfound);
app.use(errorhandler);
const PORT = process.env.PORT || 5000;
connectDB().then(() => {

  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
