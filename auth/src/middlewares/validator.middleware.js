const { body, validationResult } = require('express-validator');

const validateRegistration = [

  body('username')
    .isLength({ min: 2, max: 100 })
    .withMessage(
      'Username must be between 2 and 100 characters'
    ),

  body('email')
    .isEmail()
    .withMessage(
      'Please provide a valid email'
    ),

  body('password')
    .isLength({ min: 6 })
    .withMessage(
      'Password must be at least 6 characters long'
    ),

  body('fullName.firstName')
    .isLength({ min: 2, max: 100 })
    .withMessage(
      'First name must be between 2 and 100 characters'
    ),

  body('fullName.lastName')
    .isLength({ min: 2, max: 100 })
    .withMessage(
      'Last name must be between 2 and 100 characters'
    ),

  body('role')
    .optional()
    .isIn(['user', 'seller'])
    .withMessage(
      'Role must be either user or seller'
    ),

  // FINAL VALIDATION CHECK
  (req, res, next) => {

    const errors = validationResult(req);

    if (!errors.isEmpty()) {

      return res.status(400).json({
        success: false,
        errors: errors.array()
      });

    }

    next();

  }

];

module.exports = {
  validateRegistration
};