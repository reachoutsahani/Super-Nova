const jwt = require('jsonwebtoken');

const userModel = require('../Models/user.model');

const authMiddleware = async (req, res, next) => {

  try {

    const authHeader = req.headers.authorization;

    // CHECK AUTH HEADER
    if (!authHeader) {
      return res.status(401).json({
        message: 'Unauthorized'
      });
    }

    // HANDLE EXTRA SPACES
    const parts = authHeader.trim().split(/\s+/);

    // CHECK BEARER TOKEN FORMAT
    if (parts[0] !== 'Bearer' || !parts[1]) {
      return res.status(401).json({
        message: 'Unauthorized'
      });
    }

    const token = parts[1];

    // VERIFY TOKEN
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    // FIND USER
    const user = await userModel.findById(
      decoded.id || decoded._id
    );

    // USER NOT FOUND
    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    // REMOVE PASSWORD
    const userObject = user.toObject();

    delete userObject.password;

    // ATTACH USER
    req.user = userObject;

    next();

  } catch (error) {

    return res.status(401).json({
      message: 'Invalid or expired token'
    });

  }

};

module.exports = {
  authMiddleware
};