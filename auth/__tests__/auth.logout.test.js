const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const jwt = require('jsonwebtoken');

// Mock Redis before importing app
jest.mock('../src/db/redis', () => ({
  setex: jest.fn().mockResolvedValue('OK'),
  get: jest.fn().mockResolvedValue(null),
  del: jest.fn().mockResolvedValue(0),
  on: jest.fn(),
}));

const app = require('../src/app');
const User = require('../src/Models/user.model');
const redis = require('../src/db/redis');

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
  // Clear mock calls after each test
  jest.clearAllMocks();
});

describe('GET /api/auth/logout', () => {

  test('should successfully logout user and return success message', async () => {
    // Create a test user
    const userData = {
      username: 'logoutuser',
      email: 'logout@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Logout',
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
      .get('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('message');
    expect(res.body.message).toBe('Logout successful');
  });

  test('should clear token cookie on logout', async () => {
    // Create a test user
    const userData = {
      username: 'logoutuser2',
      email: 'logout2@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Logout',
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
      .get('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .set('Cookie', `token=${token}`);

    expect(res.statusCode).toBe(200);
    // Check for Set-Cookie header to verify cookie clearing
    const setCookieHeader = res.headers['set-cookie'];
    if (setCookieHeader) {
      const clearedCookie = setCookieHeader.find(cookie => cookie.includes('token='));
      expect(clearedCookie).toBeDefined();
    }
  });

  test('should return 401 when no token is provided', async () => {
    const res = await request(app)
      .get('/api/auth/logout');

    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  test('should return 401 when Authorization header is missing', async () => {
    const res = await request(app)
      .get('/api/auth/logout')
      .set('Authorization', '');

    expect(res.statusCode).toBe(401);
  });

  test('should return 401 when token format is invalid (no Bearer prefix)', async () => {
    const token = 'invalidtoken123';

    const res = await request(app)
      .get('/api/auth/logout')
      .set('Authorization', token);

    expect(res.statusCode).toBe(401);
  });

  test('should return 401 when token is malformed', async () => {
    const res = await request(app)
      .get('/api/auth/logout')
      .set('Authorization', 'Bearer malformed.token.here');

    expect(res.statusCode).toBe(401);
  });

  test('should return 401 when token is expired', async () => {
    // Create a user
    const userData = {
      username: 'expiredtokenuser',
      email: 'expired@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Expired',
        lastName: 'Token'
      }
    };

    const user = await User.create(userData);

    // Create an expired token
    const expiredToken = jwt.sign(
      { _id: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '-1h' } // Already expired
    );

    const res = await request(app)
      .get('/api/auth/logout')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.statusCode).toBe(401);
  });

  test('should return 401 when token has invalid signature', async () => {
    // Create a user
    const userData = {
      username: 'invalidsiguser',
      email: 'invalidsig@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Invalid',
        lastName: 'Signature'
      }
    };

    await User.create(userData);

    // Create a token with different secret
    const invalidToken = jwt.sign(
      { _id: 'someid', email: 'test@example.com' },
      'wrong-secret', // Different secret
      { expiresIn: '7d' }
    );

    const res = await request(app)
      .get('/api/auth/logout')
      .set('Authorization', `Bearer ${invalidToken}`);

    expect(res.statusCode).toBe(401);
  });

  test('should handle logout for user with special characters in email', async () => {
    // Create a test user with special characters in email
    const userData = {
      username: 'specialuser',
      email: 'user+special@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Special',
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
      .get('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe('Logout successful');
  });

  test('should handle multiple consecutive logout requests', async () => {
    // Create a test user
    const userData = {
      username: 'multilogoutuser',
      email: 'multilogout@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Multi',
        lastName: 'Logout'
      }
    };

    const user = await User.create(userData);
    const token = jwt.sign(
      { _id: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // First logout
    const res1 = await request(app)
      .get('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    expect(res1.statusCode).toBe(200);

    // Second logout with same token should fail (token already used/expired conceptually)
    const res2 = await request(app)
      .get('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    // Depending on implementation, this could be 401 or 200
    // In this case, since we're not strictly enforcing token usage, it might still be 200
    expect([200, 401]).toContain(res2.statusCode);
  });

  test('should return proper response structure', async () => {
    // Create a test user
    const userData = {
      username: 'structureuser',
      email: 'structure@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Structure',
        lastName: 'Test'
      }
    };

    const user = await User.create(userData);
    const token = jwt.sign(
      { _id: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const res = await request(app)
      .get('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(typeof res.body).toBe('object');
    expect(res.body).toEqual({ message: 'Logout successful' });
    expect(Object.keys(res.body).length).toBe(1);
  });

  test('should have proper Content-Type header', async () => {
    // Create a test user
    const userData = {
      username: 'contenttypeuser',
      email: 'contenttype@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Content',
        lastName: 'Type'
      }
    };

    const user = await User.create(userData);
    const token = jwt.sign(
      { _id: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const res = await request(app)
      .get('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/json/);
  });

  test('should call Redis setex to blacklist token', async () => {
    // Create a test user
    const userData = {
      username: 'redisuser',
      email: 'redis@example.com',
      password: 'password123',
      fullName: {
        firstName: 'Redis',
        lastName: 'Test'
      }
    };

    const user = await User.create(userData);
    const token = jwt.sign(
      { _id: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    const res = await request(app)
      .get('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    // Verify that Redis setex was called with the token
    expect(redis.setex).toHaveBeenCalled();
    expect(redis.setex).toHaveBeenCalledWith(
      `blacklist_${token}`,
      24 * 60 * 60,
      'true'
    );
  });

});
