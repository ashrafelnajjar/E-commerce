const AppError = require("../utils/AppError");
const USER = require("../models/user");
const bcrypt = require("bcrypt");
const util = require("util"); //بتمسك أي دالة شغالة بـ Callback وتحولها لـ Promise.
const jwt = require("jsonwebtoken");
const jwtSginPromise = util.promisify(jwt.sign);
const sendEmail = require("../utils/sendEmail");
const crypto = require("crypto");

const signup = async (req, res, next) => {
  const body = req.body;
  const exist = await USER.findOne({ email: body.email });
  if (exist) throw new AppError("email is already exist", 404);
  const user = await USER.create(body);
  res.status(200).json({ message: "success", user });
};
const login = async (req, res, next) => {
  const body = req.body;
  const user = await USER.findOne({ email: body.email });
  if (!user) throw new AppError("email or password is incorrect!", 400);
  const userpass = await USER.findOne( {email :body.email }).select("+password")
  const iscorrectpassword =await  bcrypt.compare(body.password, userpass.password);
  if (!iscorrectpassword)
    throw new AppError(" email or password is incorrect!", 400);
  const token = await jwtSginPromise({ sub: user.id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });

  res.status(200).json({ message: "success", user, token });
};


module.exports = {
  login,
  signup,

};
