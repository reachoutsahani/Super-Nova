const usermodel = require('../Models/user.model');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const redis = require('../db/redis');


// ================= REGISTER =================

async function register(req, res) {

  try {

    const {
      username,
      email,
      password,
      role,
      fullName: { firstName, lastName }
    } = req.body;

    // CHECK EXISTING USER
    const isUserAlreadyRegistered = await usermodel.findOne({
      $or: [
        { email },
        { username }
      ]
    });

    if (isUserAlreadyRegistered) {
      return res.status(400).json({
        message: 'User already exists'
      });
    }

    // CREATE USER
    const user = new usermodel({
      username,
      email,
      password,
      role: role || 'user',
      fullName: {
        firstName,
        lastName
      }
    });

    // SAVE USER
    await user.save();

    // GENERATE TOKEN
    const token = jwt.sign(
      {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '1d'
      }
    );

    // SET COOKIE
    res.cookie('token', token, {
      httpOnly: true,
      secure: false,
      maxAge: 24 * 60 * 60 * 1000
    });

    // RESPONSE
    return res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        addresses: user.addresses
      }
    });

  } catch (error) {

    return res.status(500).json({
      message: error.message
    });

  }

}


// ================= LOGIN =================

async function login(req, res) {

  try {

    const { email, password } = req.body;

    // FIND USER
    const user = await usermodel.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: 'Invalid email or password'
      });
    }

    // COMPARE PASSWORD
    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(400).json({
        message: 'Invalid email or password'
      });
    }

    // GENERATE TOKEN
    const token = jwt.sign(
      {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '1d'
      }
    );

    // SET COOKIE
    res.cookie('token', token, {
      httpOnly: true,
      secure: false,
      maxAge: 24 * 60 * 60 * 1000
    });

    // RESPONSE
    return res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        addresses: user.addresses
      }
    });

  } catch (error) {

    return res.status(500).json({
      message: error.message
    });

  }

}


// ================= GET CURRENT USER =================

async function getCurrentUser(req, res) {

  return res.status(200).json({
    user: req.user
  });

}


// ================= GET USER ADDRESSES =================

async function getUserAddresses(req, res) {

  try {

    const id = req.user.id;

    const user = await usermodel
      .findById(id)
      .select('addresses');

    // USER NOT FOUND
    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    return res.status(200).json({
      addresses: user.addresses
    });

  } catch (error) {

    return res.status(500).json({
      message: error.message
    });

  }

}


// ================= ADD USER ADDRESS =================

async function addUserAddress(req, res) {

  try {

    const id = req.user.id;

    const {
      addressLine1,
      city,
      state,
      pincode,
      country
    } = req.body;

    // FIND USER
    const user = await usermodel.findById(id);

    // USER NOT FOUND
    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    // CREATE NEW ADDRESS
    const newAddress = {
      addressLine1,
      city,
      state,
      pincode,
      country
    };

    // PUSH ADDRESS
    user.addresses.push(newAddress);

    // SAVE USER
    await user.save();

    return res.status(200).json({
      message: 'Address added successfully',
      addresses: user.addresses
    });

  } catch (error) {

    return res.status(500).json({
      message: error.message
    });

  }

}


// ================= DELETE USER ADDRESS =================

async function deleteUserAddress(req, res) {

  try {

    const id = req.user.id;

    const { addressId } = req.params;

    // FIND USER
    const user = await usermodel.findById(id);

    // USER NOT FOUND
    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    // FILTER ADDRESSES
    const updatedAddresses = user.addresses.filter(
      (address) =>
        address._id.toString() !== addressId
    );

    // UPDATE USER
    const updatedUser = await usermodel.findOneAndUpdate(
      { _id: id },
      {
        addresses: updatedAddresses
      },
      {
        new: true
      }
    );

    return res.status(200).json({
      message: 'Address deleted successfully',
      addresses: updatedUser.addresses
    });

  } catch (error) {

    return res.status(500).json({
      message: error.message
    });

  }

}


// ================= LOGOUT =================

async function logout(req, res) {

  try {

    const authHeader = req.headers.authorization;

    let token = null;

    // HANDLE EXTRA SPACES
    if (authHeader) {

      const parts = authHeader.trim().split(/\s+/);

      if (parts[0] === 'Bearer' && parts[1]) {
        token = parts[1];
      }

    }

    // CLEAR COOKIE
    res.clearCookie('token');

    // BLACKLIST TOKEN
    if (token) {

      await redis.setex(
        `blacklist_${token}`,
        24 * 60 * 60,
        'true'
      );

    }

    // RESPONSE
    return res.status(200).json({
      message: 'Logout successful'
    });

  } catch (error) {

    return res.status(500).json({
      message: error.message
    });

  }

}


module.exports = {
  registerUser: register,
  loginUser: login,
  getCurrentUser,
  getUserAddresses,
  addUserAddress,
  deleteUserAddress,
  logoutUser: logout
};