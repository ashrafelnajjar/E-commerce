const AppError = require("../utils/AppError")

const restrictTo = (allowedRole) => {
  return (req, res, next) => {

    if (!allowedRole === req.user.role) {
      throw new AppError("you don't have access for it", 403)
    }
    next();
  };
};
module.exports = restrictTo