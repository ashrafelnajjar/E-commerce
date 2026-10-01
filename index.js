require("dotenv").config();
const express = require("express");
const morgan = require("morgan");
const cors = require("cors");
const connectDB = require("./src/config/db");
const notfound = require("./src/middlewares/notfound");
const errorhandler = require("./src/middlewares/error");
const routerauth = require("./src/routers/auth");
const routerpost = require("./src/routers/post");
const routercomment = require("./src/routers/comment");
const routerpayment = require("./src/routers/payment");
const routerproduct = require("./src/routers/product");
const routercart = require("./src/routers/cart");
const routerorder = require("./src/routers/order");

const app = express();
app.use(express.json());

app.use("/api/v1/auth", routerauth);
app.use("/api/v1/comments", routercomment);
app.use("/api/v1/posts", routerpost);
app.use("/api/v1/orders", routerorder);
app.use("/api/v1/products", routerproduct);
app.use("/api/v1/payment", routerpayment);
app.use("/api/v1/carts", routercart);
app.use("/",(req,res)=>{
  res.status(200).json({message : "success"})
} );

app.use(notfound);
app.use(errorhandler);
const PORT = process.env.PORT || 5000;
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
