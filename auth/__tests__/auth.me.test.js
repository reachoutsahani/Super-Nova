const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const User = require('../src/Models/user.model');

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

describe('GET /api/auth/me', () => {

  test('should return authenticated user data when valid token is provided', async () => {
    // Create a test user
    const userData = {
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Test',
        lastName: 'User'
      }
    };

    const user = await User.create(userData);
    const token = jwt.sign(
      { _id: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('user');
    expect(res.body.user._id).toBe(user._id.toString());
    expect(res.body.user.email).toBe(userData.email.toLowerCase());
    expect(res.body.user.username).toBe(userData.username);
  });

  test('should return 401 when no token is provided', async () => {
    const res = await request(app)
      .get('/api/auth/me');

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('message');
    expect(res.body.message).toMatch(/token|authorization|unauthorized/i);
  });

  test('should return 401 when Authorization header is missing', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', '');

    expect(res.statusCode).toBe(401);
  });

  test('should return 401 when token format is invalid (no Bearer prefix)', async () => {
    const token = 'invalidtoken123';

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', token);

    expect(res.statusCode).toBe(401);
  });

  test('should return 401 when token is malformed', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer malformed.token.here');

    expect(res.statusCode).toBe(401);
  });

  test('should return 401 when token signature is invalid', async () => {
    const malformedToken = jwt.sign(
      { _id: '123', email: 'test@example.com' },
      'wrong-secret',
      { expiresIn: '7d' }
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${malformedToken}`);

    expect(res.statusCode).toBe(401);
  });

  test('should return 401 when token has expired', async () => {
    const userData = {
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Test',
        lastName: 'User'
      }
    };

    const user = await User.create(userData);
    const expiredToken = jwt.sign(
      { _id: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '0s' }
    );

    // Wait a moment to ensure token is expired
    await new Promise(resolve => setTimeout(resolve, 100));

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toMatch(/expired|invalid/i);
  });

  test('should return 404 when user does not exist in database', async () => {
    const fakeUserId = new mongoose.Types.ObjectId();
    const token = jwt.sign(
      { _id: fakeUserId, email: 'nonexistent@example.com' },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(404);
    expect(res.body).toHaveProperty('message');
  });

  test('should return user data with all expected fields', async () => {
    const userData = {
      username: 'fulluser',
      email: 'full@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Full',
        lastName: 'User'
      }
    };

    const user = await User.create(userData);
    const token = jwt.sign(
      { _id: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.user).toHaveProperty('_id');
    expect(res.body.user).toHaveProperty('username');
    expect(res.body.user).toHaveProperty('email');
    expect(res.body.user).toHaveProperty('fullName');
    expect(res.body.user.fullName).toHaveProperty('firstName');
    expect(res.body.user.fullName).toHaveProperty('lastName');
  });

  test('should not return password field in response', async () => {
    const userData = {
      username: 'secureuser',
      email: 'secure@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Secure',
        lastName: 'User'
      }
    };

    const user = await User.create(userData);
    const token = jwt.sign(
      { _id: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.user).not.toHaveProperty('password');
  });

  test('should handle Bearer token with extra spaces', async () => {
    const userData = {
      username: 'spaceuser',
      email: 'space@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Space',
        lastName: 'User'
      }
    };

    const user = await User.create(userData);
    const token = jwt.sign(
      { _id: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer  ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.user).toBeTruthy();
  });

});
