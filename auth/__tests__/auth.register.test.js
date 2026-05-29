const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');

jest.setTimeout(30000);

// JWT secret for tests
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

let mongoServer;

beforeAll(async () => {

  mongoServer = await MongoMemoryServer.create();

  const uri = mongoServer.getUri();

  await mongoose.connect(uri);

});

afterAll(async () => {

  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }

});

afterEach(async () => {

  const collections = mongoose.connection.collections;

  for (const key in collections) {
    await collections[key].deleteMany({});
  }

});


test('POST /api/auth/register should create a new user and return token', async () => {

  const payload = {

    username: 'testuser',

    email: 'test@example.com',

    password: 'password123',

    fullName: {
      firstName: 'Test',
      lastName: 'User'
    }

  };

  const res = await request(app)
    .post('/api/auth/register')
    .send(payload);

  if (res.statusCode !== 201) {

    // eslint-disable-next-line no-console
    console.error('Registration response body:', res.body);

  }

  expect(res.statusCode).toBe(201);

  expect(res.body).toHaveProperty('token');

  expect(res.body).toHaveProperty('user');

  expect(res.body.user.email).toBe(payload.email.toLowerCase());

  // Verify user exists in DB
  const User = require('../src/Models/user.model');

  const userInDb = await User.findOne({
    email: payload.email.toLowerCase()
  });

  expect(userInDb).not.toBeNull();

});