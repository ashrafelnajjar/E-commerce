const express = require("express");
const router = express.Router();
const joivalidation = require("../middlewares/joi-validation");
const { loginSchema, signupSchema } = require("../validators/auth");
const {
  login,
  signup,
 
} = require("../controllers/auth");

router.post("/signup", joivalidation(signupSchema), signup);
router.post("/login", joivalidation(loginSchema), login);




module.exports = router;