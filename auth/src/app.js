const express = require('express');
const cookieParser = require('cookie-parser');

const app = express();

app.use(express.json());
app.use(cookieParser());

console.log('APP FILE LOADED');

// IMPORT ROUTES
const authRoutes = require('./routes/auth.routes');

console.log('AUTH ROUTES IMPORTED');

// USE ROUTES
app.use('/api/auth', authRoutes);

// ROOT ROUTE
app.get('/', (req, res) => {
  res.send('API is running 🚀');
});

module.exports = app;