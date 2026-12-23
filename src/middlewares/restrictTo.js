const AppError = require("../utils/AppError")

const restrictTo = (...allowedRoles) => {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user?.role)) {
      throw new AppError("you don't have access for it", 403)
    }
    next()
  };
};
module.exports = restrictTo
