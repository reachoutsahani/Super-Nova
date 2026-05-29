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

test('POST /api/auth/login should authenticate user and return token', async () => {

  const payload = {
    username: 'loginuser',
    email: 'login@example.com',
    password: 'password123',
    fullName: {
      firstName: 'Login',
      lastName: 'User'
    }
  };

  // Register the user first
  const reg = await request(app)
    .post('/api/auth/register')
    .send(payload);

  expect(reg.statusCode).toBe(201);

  // Attempt login
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: payload.email, password: payload.password });

  if (res.statusCode !== 200) {
    // eslint-disable-next-line no-console
    console.error('Login response body:', res.body);
  }

  expect(res.statusCode).toBe(200);
  expect(res.body).toHaveProperty('token');
  expect(res.body).toHaveProperty('user');
  expect(res.body.user.email).toBe(payload.email.toLowerCase());

});
