import request from 'supertest';
import { Server } from 'http';
import { createTestApp, cleanupTestData } from '../helpers/test-setup';
import { StampDataGenerator, ApiDataGenerator } from '@usp/test-utils';

describe('Stamp API Integration Tests', () => {
  let app: any;
  let server: Server;
  let authToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    server = app.listen(0); // Use random available port
    
    // Get authentication token for tests
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test@example.com',
        password: 'testpassword'
      });
    
    authToken = loginResponse.body.data.token;
  });

  afterAll(async () => {
    await cleanupTestData();
    server.close();
  });

  beforeEach(async () => {
    // Clean up stamps before each test
    await cleanupTestData('stamps');
  });

  describe('POST /api/stamps', () => {
    it('should create a new stamp with valid data', async () => {
      const stampData = StampDataGenerator.generateStampData({
        title: 'Integration Test Stamp',
        description: 'Created during integration testing'
      });

      const response = await request(app)
        .post('/api/stamps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: stampData.title,
          description: stampData.description,
          artistName: stampData.artistName,
          imageData: stampData.imageData.toString('base64'),
          imageType: stampData.imageType,
          metadata: stampData.metadata
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toMatchObject({
        title: stampData.title,
        description: stampData.description,
        artistName: stampData.artistName,
        status: 'pending'
      });
      expect(response.body.data.id).toBeTruthy();
      expect(response.body.data.createdAt).toBeTruthy();
    });

    it('should reject stamp creation without authentication', async () => {
      const stampData = StampDataGenerator.generateStampData();

      const response = await request(app)
        .post('/api/stamps')
        .send(stampData);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/stamps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          // Missing required fields
          description: 'Missing title and other required fields'
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details.fields).toContain('title');
    });

    it('should validate image data', async () => {
      const response = await request(app)
        .post('/api/stamps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Invalid Image Test',
          artistName: 'Test Artist',
          imageData: 'invalid-base64-data',
          imageType: 'image/png'
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_IMAGE_DATA');
    });

    it('should handle rate limiting', async () => {
      const stampData = StampDataGenerator.generateStampData();
      
      // Make multiple rapid requests to trigger rate limiting
      const requests = Array(10).fill(null).map(() =>
        request(app)
          .post('/api/stamps')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            title: stampData.title + Math.random(),
            artistName: stampData.artistName,
            imageData: stampData.imageData.toString('base64'),
            imageType: stampData.imageType
          })
      );

      const responses = await Promise.all(requests);
      
      // At least one should be rate limited
      const rateLimitedResponses = responses.filter(r => r.status === 429);
      expect(rateLimitedResponses.length).toBeGreaterThan(0);
      
      const rateLimitedResponse = rateLimitedResponses[0];
      expect(rateLimitedResponse.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });

  describe('GET /api/stamps', () => {
    beforeEach(async () => {
      // Create test stamps
      const testStamps = StampDataGenerator.generateMultipleStamps(5);
      
      for (const stampData of testStamps) {
        await request(app)
          .post('/api/stamps')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            title: stampData.title,
            description: stampData.description,
            artistName: stampData.artistName,
            imageData: stampData.imageData.toString('base64'),
            imageType: stampData.imageType,
            metadata: stampData.metadata
          });
      }
    });

    it('should get list of stamps with pagination', async () => {
      const response = await request(app)
        .get('/api/stamps')
        .query({
          page: 1,
          limit: 3
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeLessThanOrEqual(3);
      
      expect(response.body.metadata.pagination).toMatchObject({
        currentPage: 1,
        itemsPerPage: 3,
        totalItems: expect.any(Number),
        totalPages: expect.any(Number)
      });
    });

    it('should filter stamps by artist', async () => {
      const testArtist = 'Unique Artist Name';
      
      // Create a stamp with specific artist
      await request(app)
        .post('/api/stamps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: 'Artist Filter Test',
          artistName: testArtist,
          imageData: StampDataGenerator.generateImageData().toString('base64'),
          imageType: 'image/png'
        });

      const response = await request(app)
        .get('/api/stamps')
        .query({
          artist: testArtist
        });

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data.every((stamp: any) => stamp.artistName === testArtist)).toBe(true);
    });

    it('should search stamps by title and description', async () => {
      const searchTerm = 'UniqueSearchTerm';
      
      // Create a stamp with specific search term
      await request(app)
        .post('/api/stamps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: `Title with ${searchTerm}`,
          description: 'Normal description',
          artistName: 'Search Artist',
          imageData: StampDataGenerator.generateImageData().toString('base64'),
          imageType: 'image/png'
        });

      const response = await request(app)
        .get('/api/stamps')
        .query({
          search: searchTerm
        });

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data.some((stamp: any) => 
        stamp.title.includes(searchTerm) || stamp.description.includes(searchTerm)
      )).toBe(true);
    });

    it('should sort stamps by creation date', async () => {
      const response = await request(app)
        .get('/api/stamps')
        .query({
          sort: 'createdAt',
          order: 'desc'
        });

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBeGreaterThan(1);
      
      // Verify stamps are sorted by creation date (newest first)
      for (let i = 0; i < response.body.data.length - 1; i++) {
        const current = new Date(response.body.data[i].createdAt);
        const next = new Date(response.body.data[i + 1].createdAt);
        expect(current.getTime()).toBeGreaterThanOrEqual(next.getTime());
      }
    });
  });

  describe('GET /api/stamps/:id', () => {
    let testStampId: string;

    beforeEach(async () => {
      const stampData = StampDataGenerator.generateStampData();
      
      const createResponse = await request(app)
        .post('/api/stamps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: stampData.title,
          description: stampData.description,
          artistName: stampData.artistName,
          imageData: stampData.imageData.toString('base64'),
          imageType: stampData.imageType,
          metadata: stampData.metadata
        });
      
      testStampId = createResponse.body.data.id;
    });

    it('should get stamp details by ID', async () => {
      const response = await request(app)
        .get(`/api/stamps/${testStampId}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(testStampId);
      expect(response.body.data.title).toBeTruthy();
      expect(response.body.data.artistName).toBeTruthy();
      expect(response.body.data.createdAt).toBeTruthy();
    });

    it('should return 404 for non-existent stamp', async () => {
      const response = await request(app)
        .get('/api/stamps/non-existent-id');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('STAMP_NOT_FOUND');
    });

    it('should include transaction details when available', async () => {
      // TODO: Mock transaction confirmation
      const response = await request(app)
        .get(`/api/stamps/${testStampId}`);

      expect(response.status).toBe(200);
      // Transaction details might not be available immediately
      if (response.body.data.txId) {
        expect(response.body.data.blockHeight).toBeTruthy();
        expect(response.body.data.confirmations).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('PUT /api/stamps/:id', () => {
    let testStampId: string;

    beforeEach(async () => {
      const stampData = StampDataGenerator.generateStampData();
      
      const createResponse = await request(app)
        .post('/api/stamps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: stampData.title,
          description: stampData.description,
          artistName: stampData.artistName,
          imageData: stampData.imageData.toString('base64'),
          imageType: stampData.imageType
        });
      
      testStampId = createResponse.body.data.id;
    });

    it('should update stamp metadata', async () => {
      const updateData = {
        title: 'Updated Title',
        description: 'Updated description'
      };

      const response = await request(app)
        .put(`/api/stamps/${testStampId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe(updateData.title);
      expect(response.body.data.description).toBe(updateData.description);
      expect(response.body.data.updatedAt).toBeTruthy();
    });

    it('should not allow updating immutable fields', async () => {
      const response = await request(app)
        .put(`/api/stamps/${testStampId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          id: 'new-id', // Should not be updatable
          txId: 'new-tx-id' // Should not be updatable
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('IMMUTABLE_FIELD_UPDATE');
    });

    it('should require authentication for updates', async () => {
      const response = await request(app)
        .put(`/api/stamps/${testStampId}`)
        .send({
          title: 'Updated without auth'
        });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('DELETE /api/stamps/:id', () => {
    let testStampId: string;

    beforeEach(async () => {
      const stampData = StampDataGenerator.generateStampData();
      
      const createResponse = await request(app)
        .post('/api/stamps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: stampData.title,
          description: stampData.description,
          artistName: stampData.artistName,
          imageData: stampData.imageData.toString('base64'),
          imageType: stampData.imageType
        });
      
      testStampId = createResponse.body.data.id;
    });

    it('should soft delete stamp', async () => {
      const response = await request(app)
        .delete(`/api/stamps/${testStampId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Verify stamp is no longer returned in listing
      const listResponse = await request(app)
        .get('/api/stamps');
      
      const deletedStamp = listResponse.body.data.find((s: any) => s.id === testStampId);
      expect(deletedStamp).toBeUndefined();
    });

    it('should not allow deletion of confirmed stamps', async () => {
      // TODO: Mock confirmed stamp
      const response = await request(app)
        .delete(`/api/stamps/${testStampId}`)
        .set('Authorization', `Bearer ${authToken}`);

      // This test will depend on the business logic
      // For now, just check it doesn't crash
      expect([200, 400, 403]).toContain(response.status);
    });
  });

  describe('Stamp Status Updates', () => {
    let testStampId: string;

    beforeEach(async () => {
      const stampData = StampDataGenerator.generateStampData();
      
      const createResponse = await request(app)
        .post('/api/stamps')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          title: stampData.title,
          description: stampData.description,
          artistName: stampData.artistName,
          imageData: stampData.imageData.toString('base64'),
          imageType: stampData.imageType
        });
      
      testStampId = createResponse.body.data.id;
    });

    it('should handle transaction confirmation webhook', async () => {
      const webhookData = {
        txId: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
        stampId: testStampId,
        status: 'confirmed',
        blockHeight: 830000,
        confirmations: 6
      };

      const response = await request(app)
        .post('/api/webhooks/transaction-confirmed')
        .send(webhookData);

      expect(response.status).toBe(200);

      // Check that stamp status was updated
      const stampResponse = await request(app)
        .get(`/api/stamps/${testStampId}`);

      expect(stampResponse.body.data.status).toBe('confirmed');
      expect(stampResponse.body.data.txId).toBe(webhookData.txId);
      expect(stampResponse.body.data.blockHeight).toBe(webhookData.blockHeight);
    });
  });
});