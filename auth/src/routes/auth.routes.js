const express = require('express');

const router = express.Router();

const validator = require('../middlewares/validator.middleware');

const { authMiddleware } = require('../middlewares/auth.middleware');

const authController = require('../controllers/auth.controller');


// ================= TEST ROUTE =================

router.get('/test', (req, res) => {
  res.send('Auth route working');
});


// ================= REGISTER ROUTE =================

router.post(
  '/register',
  validator.validateRegistration,
  authController.registerUser
);


// ================= LOGIN ROUTE =================

router.post(
  '/login',
  authController.loginUser
);


// ================= GET CURRENT USER =================

router.get(
  '/me',
  authMiddleware,
  authController.getCurrentUser
);


// ================= GET USER ADDRESSES =================

router.get(
  '/addresses',
  authMiddleware,
  authController.getUserAddresses
);


// ================= ADD USER ADDRESS =================

router.post(
  '/users/me/address',
  authMiddleware,
  authController.addUserAddress
);


// ================= LOGOUT ROUTE =================

router.get(
  '/logout',
  authMiddleware,
  authController.logoutUser
);


module.exports = router;