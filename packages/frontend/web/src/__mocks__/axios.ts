const mockAxiosInstance = {
  get: jest.fn(() => Promise.resolve({ data: {} })),
  post: jest.fn(() => Promise.resolve({ data: {} })),
  put: jest.fn(() => Promise.resolve({ data: {} })),
  delete: jest.fn(() => Promise.resolve({ data: {} })),
  patch: jest.fn(() => Promise.resolve({ data: {} })),
  request: jest.fn(() => Promise.resolve({ data: {} })),
  interceptors: {
    request: {
      use: jest.fn(),
      clear: jest.fn(),
      eject: jest.fn(),
    },
    response: {
      use: jest.fn(),
      clear: jest.fn(),
      eject: jest.fn(),
    },
  },
  defaults: {
    baseURL: '',
    timeout: 0,
    headers: {},
  },
  getUri: jest.fn(),
  isCancel: jest.fn(),
  CancelToken: {
    source: jest.fn(),
  },
  Cancel: jest.fn(),
};

export default {
  ...mockAxiosInstance,
  create: jest.fn(() => mockAxiosInstance),
  isAxiosError: jest.fn(),
  toFormData: jest.fn(),
  formToJSON: jest.fn(),
  CancelToken: mockAxiosInstance.CancelToken,
  Cancel: mockAxiosInstance.Cancel,
  isCancel: mockAxiosInstance.isCancel,
};