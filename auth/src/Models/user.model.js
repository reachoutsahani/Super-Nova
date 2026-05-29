const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const addressSchema = new mongoose.Schema({
  city: String,
  state: String,
  country: String,
  zipCode: String,
});

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    fullName: {
      firstName: {
        type: String,
        required: true,
      },

      lastName: {
        type: String,
        required: true,
      }
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },

    password: {
      type: String,
      required: true,
    },

    role: {
      type: String,
      enum: ['user', 'seller'],
      default: 'user',
    },

    shopName: {
      type: String,
      default: '',
    },

    addresses: [addressSchema],

    isVerifiedSeller: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);


// HASH PASSWORD
userSchema.pre('save', async function () {

  if (!this.isModified('password')) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 10);

});


// COMPARE PASSWORD
userSchema.methods.comparePassword = async function (enteredPassword) {

  return await bcrypt.compare(
    enteredPassword,
    this.password
  );

};


// GENERATE TOKEN
userSchema.methods.generateToken = function () {

  return jwt.sign(
    {
      id: this._id,
      role: this.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: '7d',
    }
  );

};


const User = mongoose.model('User', userSchema);

module.exports = User;