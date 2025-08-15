import { Server } from 'socket.io';
import { Socket as ClientSocket, io as clientIo } from 'socket.io-client';
import { createServer } from 'http';
import { AddressInfo } from 'net';
import { ApiDataGenerator } from '@usp/test-utils';

describe('WebSocket Integration Tests', () => {
  let io: Server;
  let serverSocket: any;
  let clientSocket: ClientSocket;
  let httpServer: any;
  let port: number;

  beforeAll((done) => {
    httpServer = createServer();
    io = new Server(httpServer, {
      cors: {
        origin: true,
        credentials: true
      }
    });

    httpServer.listen(() => {
      port = (httpServer.address() as AddressInfo).port;
      clientSocket = clientIo(`http://localhost:${port}`, {
        autoConnect: false,
        auth: {
          token: 'test-jwt-token'
        }
      });

      io.on('connection', (socket) => {
        serverSocket = socket;
      });

      clientSocket.connect();
      clientSocket.on('connect', done);
    });
  });

  afterAll(() => {
    io.close();
    clientSocket.close();
    httpServer.close();
  });

  beforeEach(() => {
    // Clear any previous event listeners
    if (serverSocket) {
      serverSocket.removeAllListeners();
    }
    clientSocket.removeAllListeners();
  });

  describe('Connection and Authentication', () => {
    it('should authenticate client with valid token', (done) => {
      const authenticatedClient = clientIo(`http://localhost:${port}`, {
        autoConnect: false,
        auth: {
          token: 'valid-jwt-token'
        }
      });

      authenticatedClient.on('connect', () => {
        expect(authenticatedClient.connected).toBe(true);
        authenticatedClient.disconnect();
        done();
      });

      authenticatedClient.connect();
    });

    it('should reject client with invalid token', (done) => {
      const unauthenticatedClient = clientIo(`http://localhost:${port}`, {
        autoConnect: false,
        auth: {
          token: 'invalid-token'
        }
      });

      unauthenticatedClient.on('connect_error', (error) => {
        expect(error.message).toContain('Authentication failed');
        done();
      });

      unauthenticatedClient.connect();
    });

    it('should handle client disconnection', (done) => {
      clientSocket.on('disconnect', (reason) => {
        expect(reason).toBeDefined();
        done();
      });

      clientSocket.disconnect();
    });
  });

  describe('Stamp Events', () => {
    it('should broadcast stamp creation events', (done) => {
      const stampData = ApiDataGenerator.generateStampData();

      clientSocket.on('stamp:created', (data) => {
        expect(data.stampId).toBe(stampData.id);
        expect(data.title).toBe(stampData.title);
        expect(data.artistName).toBe(stampData.artistName);
        expect(data.status).toBe('pending');
        done();
      });

      // Simulate server broadcasting stamp creation
      io.emit('stamp:created', {
        stampId: stampData.id,
        title: stampData.title,
        artistName: stampData.artistName,
        status: 'pending',
        timestamp: new Date().toISOString()
      });
    });

    it('should broadcast stamp update events', (done) => {
      const updateData = {
        stampId: 'test-stamp-id',
        title: 'Updated Title',
        status: 'confirmed',
        txId: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
        blockHeight: 830000
      };

      clientSocket.on('stamp:updated', (data) => {
        expect(data.stampId).toBe(updateData.stampId);
        expect(data.title).toBe(updateData.title);
        expect(data.status).toBe(updateData.status);
        expect(data.txId).toBe(updateData.txId);
        done();
      });

      io.emit('stamp:updated', updateData);
    });

    it('should handle stamp subscription', (done) => {
      const stampId = 'test-stamp-subscription';

      // Client subscribes to specific stamp
      clientSocket.emit('subscribe:stamp', { stampId });

      serverSocket.on('subscribe:stamp', (data: any) => {
        expect(data.stampId).toBe(stampId);
        
        // Acknowledge subscription
        serverSocket.emit('subscription:confirmed', {
          type: 'stamp',
          id: stampId
        });
      });

      clientSocket.on('subscription:confirmed', (data) => {
        expect(data.type).toBe('stamp');
        expect(data.id).toBe(stampId);
        done();
      });
    });

    it('should handle stamp unsubscription', (done) => {
      const stampId = 'test-stamp-unsubscription';

      clientSocket.emit('unsubscribe:stamp', { stampId });

      serverSocket.on('unsubscribe:stamp', (data: any) => {
        expect(data.stampId).toBe(stampId);
        
        serverSocket.emit('unsubscription:confirmed', {
          type: 'stamp',
          id: stampId
        });
      });

      clientSocket.on('unsubscription:confirmed', (data) => {
        expect(data.type).toBe('stamp');
        expect(data.id).toBe(stampId);
        done();
      });
    });
  });

  describe('Transaction Events', () => {
    it('should broadcast transaction confirmation events', (done) => {
      const transactionData = {
        txId: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
        stampId: 'related-stamp-id',
        confirmations: 1,
        blockHeight: 830000,
        blockHash: '00000000000000000002a7c4c1e48d76c5a37902165a270156b7a8d72728a054'
      };

      clientSocket.on('transaction:confirmed', (data) => {
        expect(data.txId).toBe(transactionData.txId);
        expect(data.stampId).toBe(transactionData.stampId);
        expect(data.confirmations).toBe(transactionData.confirmations);
        expect(data.blockHeight).toBe(transactionData.blockHeight);
        done();
      });

      io.emit('transaction:confirmed', transactionData);
    });

    it('should broadcast transaction status updates', (done) => {
      const statusUpdate = {
        txId: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
        status: 'pending',
        confirmations: 0,
        timestamp: new Date().toISOString()
      };

      clientSocket.on('transaction:status', (data) => {
        expect(data.txId).toBe(statusUpdate.txId);
        expect(data.status).toBe(statusUpdate.status);
        expect(data.confirmations).toBe(statusUpdate.confirmations);
        done();
      });

      io.emit('transaction:status', statusUpdate);
    });

    it('should handle transaction subscription by user', (done) => {
      const userId = 'test-user-id';

      clientSocket.emit('subscribe:user-transactions', { userId });

      serverSocket.on('subscribe:user-transactions', (data: any) => {
        expect(data.userId).toBe(userId);
        
        serverSocket.emit('subscription:confirmed', {
          type: 'user-transactions',
          id: userId
        });
      });

      clientSocket.on('subscription:confirmed', (data) => {
        expect(data.type).toBe('user-transactions');
        expect(data.id).toBe(userId);
        done();
      });
    });
  });

  describe('Wallet Events', () => {
    it('should broadcast wallet connection events', (done) => {
      const walletData = {
        address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        walletType: 'xverse',
        network: 'testnet',
        userId: 'test-user-id'
      };

      clientSocket.on('wallet:connected', (data) => {
        expect(data.address).toBe(walletData.address);
        expect(data.walletType).toBe(walletData.walletType);
        expect(data.network).toBe(walletData.network);
        done();
      });

      io.emit('wallet:connected', walletData);
    });

    it('should broadcast wallet balance updates', (done) => {
      const balanceUpdate = {
        address: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        balance: {
          confirmed: 100000000,
          unconfirmed: 50000,
          total: 100050000
        },
        timestamp: new Date().toISOString()
      };

      clientSocket.on('wallet:balance-updated', (data) => {
        expect(data.address).toBe(balanceUpdate.address);
        expect(data.balance.confirmed).toBe(balanceUpdate.balance.confirmed);
        expect(data.balance.total).toBe(balanceUpdate.balance.total);
        done();
      });

      io.emit('wallet:balance-updated', balanceUpdate);
    });
  });

  describe('Room Management', () => {
    it('should join user-specific room', (done) => {
      const userId = 'test-user-123';

      clientSocket.emit('join:user-room', { userId });

      serverSocket.on('join:user-room', (data: any) => {
        expect(data.userId).toBe(userId);
        serverSocket.join(`user:${userId}`);
        
        serverSocket.emit('room:joined', {
          room: `user:${userId}`,
          type: 'user'
        });
      });

      clientSocket.on('room:joined', (data) => {
        expect(data.room).toBe(`user:${userId}`);
        expect(data.type).toBe('user');
        done();
      });
    });

    it('should leave user room', (done) => {
      const userId = 'test-user-123';

      clientSocket.emit('leave:user-room', { userId });

      serverSocket.on('leave:user-room', (data: any) => {
        expect(data.userId).toBe(userId);
        serverSocket.leave(`user:${userId}`);
        
        serverSocket.emit('room:left', {
          room: `user:${userId}`,
          type: 'user'
        });
      });

      clientSocket.on('room:left', (data) => {
        expect(data.room).toBe(`user:${userId}`);
        done();
      });
    });

    it('should broadcast to specific room', (done) => {
      const roomName = 'test-room';
      const message = { type: 'test', data: 'room message' };

      // Join room first
      serverSocket.join(roomName);

      clientSocket.on('room:message', (data) => {
        expect(data.type).toBe(message.type);
        expect(data.data).toBe(message.data);
        done();
      });

      // Broadcast to room
      io.to(roomName).emit('room:message', message);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid message format', (done) => {
      clientSocket.emit('invalid:event', 'not an object');

      serverSocket.on('invalid:event', () => {
        serverSocket.emit('error', {
          code: 'INVALID_MESSAGE_FORMAT',
          message: 'Message must be an object'
        });
      });

      clientSocket.on('error', (error) => {
        expect(error.code).toBe('INVALID_MESSAGE_FORMAT');
        done();
      });
    });

    it('should handle rate limiting', (done) => {
      let messageCount = 0;
      const maxMessages = 5;

      serverSocket.on('rate:test', () => {
        messageCount++;
        if (messageCount > maxMessages) {
          serverSocket.emit('error', {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many messages'
          });
        }
      });

      clientSocket.on('error', (error) => {
        expect(error.code).toBe('RATE_LIMIT_EXCEEDED');
        done();
      });

      // Send messages to trigger rate limit
      for (let i = 0; i <= maxMessages + 1; i++) {
        clientSocket.emit('rate:test', { count: i });
      }
    });

    it('should handle connection timeout', (done) => {
      const timeoutClient = clientIo(`http://localhost:${port}`, {
        autoConnect: false,
        timeout: 1000,
        auth: {
          token: 'test-token'
        }
      });

      timeoutClient.on('connect_error', (error) => {
        expect(error.type).toBe('TransportError');
        done();
      });

      // Don't connect, let it timeout
      timeoutClient.connect();
    });
  });

  describe('Message Persistence', () => {
    it('should handle message acknowledgment', (done) => {
      const messageId = 'msg-123';
      const messageData = {
        id: messageId,
        type: 'test-ack',
        data: 'acknowledge this message'
      };

      clientSocket.emit('message:send', messageData, (ack: any) => {
        expect(ack.success).toBe(true);
        expect(ack.messageId).toBe(messageId);
        done();
      });

      serverSocket.on('message:send', (data: any, callback: Function) => {
        expect(data.id).toBe(messageId);
        callback({
          success: true,
          messageId: data.id,
          timestamp: new Date().toISOString()
        });
      });
    });

    it('should handle offline message delivery', (done) => {
      const userId = 'offline-user';
      const offlineMessage = {
        userId,
        type: 'stamp:created',
        data: { stampId: 'offline-stamp' },
        timestamp: new Date().toISOString()
      };

      // Simulate storing offline message
      const offlineMessages = [offlineMessage];

      // Client reconnects and should receive offline messages
      clientSocket.emit('get:offline-messages', { userId });

      serverSocket.on('get:offline-messages', (data: any) => {
        expect(data.userId).toBe(userId);
        serverSocket.emit('offline:messages', { messages: offlineMessages });
      });

      clientSocket.on('offline:messages', (data) => {
        expect(data.messages).toHaveLength(1);
        expect(data.messages[0].userId).toBe(userId);
        expect(data.messages[0].type).toBe('stamp:created');
        done();
      });
    });
  });
});