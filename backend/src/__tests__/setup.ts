/**
 * Test Setup File
 * Configures test environment, mocks, and global utilities
 */

import dotenv from 'dotenv';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Global test configuration
global.testConfig = {
  mongoUri: process.env.MONGO_URI_TEST || 'mongodb://localhost:27017/rootproducts-test',
  jwtSecret: process.env.JWT_SECRET_TEST || 'test-secret-key-12345',
  timeout: 10000,
};

// Mock logger to reduce console noise during tests
jest.mock('../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
  setupLogging: jest.fn(),
}));

// Mock external services
jest.mock('../utils/emailService', () => ({
  sendOrderConfirmationEmail: jest.fn().mockResolvedValue(true),
  sendOrderStatusEmail: jest.fn().mockResolvedValue(true),
  sendLowStockAlertEmail: jest.fn().mockResolvedValue(true),
}));

jest.mock('../utils/smsService', () => ({
  smsService: {
    sendOrderConfirmationSMS: jest.fn().mockResolvedValue(true),
    sendOrderStatusSMS: jest.fn().mockResolvedValue(true),
    sendPaymentReceivedSMS: jest.fn().mockResolvedValue(true),
  },
}));

// Extend global test utilities
declare global {
  var testConfig: {
    mongoUri: string;
    jwtSecret: string;
    timeout: number;
  };
}

// Suppress console warnings during tests
const originalError = console.error;
beforeAll(() => {
  console.error = (...args: any[]) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes('Warning: ReactDOM.render')
    ) {
      return;
    }
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});

// Global test timeout
jest.setTimeout(global.testConfig.timeout);
