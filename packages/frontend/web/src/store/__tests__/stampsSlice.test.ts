/**
 * Unit tests for stamps slice
 */

import { configureStore } from '@reduxjs/toolkit';
import stampsReducer, {
  setSelectedStamp,
  setFilter,
  clearFilter,
  setPagination,
  clearError,
  updateStampOptimistically,
  stampStatusUpdated,
  fetchStamps,
  createStamp,
  updateStamp,
  deleteStamp,
  selectStamps,
  selectSelectedStamp,
  selectStampsLoading,
  selectStampsError,
  selectFilteredStamps,
  selectStampById,
  selectStampsCount
} from '../stamps/stampsSlice';
import type { StampsState, Stamp, RootState } from '../types';

// Mock store for testing
const createMockStore = (initialState?: Partial<StampsState>) => {
  return configureStore({
    reducer: {
      stamps: stampsReducer
    },
    preloadedState: {
      stamps: {
        stamps: [],
        selectedStamp: null,
        filter: {},
        pagination: { page: 1, limit: 10, total: 0 },
        totalStamps: 0,
        loading: false,
        error: null,
        ...initialState
      }
    }
  });
};

const mockStamp: Stamp = {
  id: '1',
  name: 'Test Stamp',
  description: 'Test description',
  imageUrl: '/test.jpg',
  mimeType: 'image/jpeg',
  size: 1024,
  createdAt: '2023-01-01T00:00:00Z',
  updatedAt: '2023-01-01T00:00:00Z',
  status: 'pending',
  tags: ['test', 'art'],
  metadata: { artist: 'Test Artist' }
};

describe('stampsSlice', () => {
  describe('reducers', () => {
    it('should handle setSelectedStamp', () => {
      const store = createMockStore();
      
      store.dispatch(setSelectedStamp(mockStamp));
      
      const state = store.getState().stamps;
      expect(state.selectedStamp).toEqual(mockStamp);
    });

    it('should handle setFilter', () => {
      const store = createMockStore();
      const filter = { status: 'confirmed' as const, search: 'test' };
      
      store.dispatch(setFilter(filter));
      
      const state = store.getState().stamps;
      expect(state.filter).toEqual(filter);
      expect(state.pagination.page).toBe(1); // Should reset page
    });

    it('should handle clearFilter', () => {
      const store = createMockStore({
        filter: { status: 'confirmed', search: 'test' },
        pagination: { page: 2, limit: 10, total: 0 }
      });
      
      store.dispatch(clearFilter());
      
      const state = store.getState().stamps;
      expect(state.filter).toEqual({});
      expect(state.pagination.page).toBe(1);
    });

    it('should handle setPagination', () => {
      const store = createMockStore();
      
      store.dispatch(setPagination({ page: 2, limit: 20 }));
      
      const state = store.getState().stamps;
      expect(state.pagination.page).toBe(2);
      expect(state.pagination.limit).toBe(20);
    });

    it('should handle clearError', () => {
      const store = createMockStore({ error: 'Test error' });
      
      store.dispatch(clearError());
      
      const state = store.getState().stamps;
      expect(state.error).toBeNull();
    });

    it('should handle updateStampOptimistically', () => {
      const store = createMockStore({ stamps: [mockStamp] });
      const updates = { name: 'Updated Name', status: 'confirmed' as const };
      
      store.dispatch(updateStampOptimistically({ id: '1', updates }));
      
      const state = store.getState().stamps;
      expect(state.stamps[0].name).toBe('Updated Name');
      expect(state.stamps[0].status).toBe('confirmed');
    });

    it('should handle stampStatusUpdated', () => {
      const store = createMockStore({ stamps: [mockStamp] });
      
      store.dispatch(stampStatusUpdated({
        id: '1',
        status: 'confirmed',
        txid: 'abc123',
        blockHeight: 800000
      }));
      
      const state = store.getState().stamps;
      expect(state.stamps[0].status).toBe('confirmed');
      expect(state.stamps[0].txid).toBe('abc123');
      expect(state.stamps[0].blockHeight).toBe(800000);
    });
  });

  describe('async thunks', () => {
    // Mock API calls
    beforeEach(() => {
      // Reset any mocks
      jest.clearAllMocks();
    });

    it('should handle fetchStamps pending', () => {
      const store = createMockStore();
      
      store.dispatch(fetchStamps.pending('', { page: 1, limit: 10 }));
      
      const state = store.getState().stamps;
      expect(state.loading).toBe(true);
      expect(state.error).toBeNull();
    });

    it('should handle fetchStamps fulfilled', () => {
      const store = createMockStore();
      const payload = { stamps: [mockStamp], total: 1 };
      
      store.dispatch(fetchStamps.fulfilled(payload, '', { page: 1, limit: 10 }));
      
      const state = store.getState().stamps;
      expect(state.loading).toBe(false);
      expect(state.stamps).toEqual([mockStamp]);
      expect(state.totalStamps).toBe(1);
      expect(state.pagination.total).toBe(1);
    });

    it('should handle fetchStamps rejected', () => {
      const store = createMockStore();
      const error = new Error('Fetch failed');
      
      store.dispatch(fetchStamps.rejected(error, '', { page: 1, limit: 10 }));
      
      const state = store.getState().stamps;
      expect(state.loading).toBe(false);
      expect(state.error).toBe('Fetch failed');
    });

    it('should handle createStamp fulfilled', () => {
      const store = createMockStore();
      
      store.dispatch(createStamp.fulfilled(mockStamp, '', {
        name: 'Test',
        description: 'Test',
        file: new File([''], 'test.jpg'),
        tags: []
      }));
      
      const state = store.getState().stamps;
      expect(state.loading).toBe(false);
      expect(state.stamps).toContain(mockStamp);
      expect(state.totalStamps).toBe(1);
    });

    it('should handle updateStamp fulfilled', () => {
      const store = createMockStore({ stamps: [mockStamp] });
      const updatedStamp = { ...mockStamp, name: 'Updated Name' };
      
      store.dispatch(updateStamp.fulfilled(updatedStamp, '', { id: '1', updates: { name: 'Updated Name' } }));
      
      const state = store.getState().stamps;
      expect(state.loading).toBe(false);
      expect(state.stamps[0].name).toBe('Updated Name');
    });

    it('should handle deleteStamp fulfilled', () => {
      const store = createMockStore({ 
        stamps: [mockStamp],
        selectedStamp: mockStamp,
        totalStamps: 1
      });
      
      store.dispatch(deleteStamp.fulfilled('1', '', '1'));
      
      const state = store.getState().stamps;
      expect(state.loading).toBe(false);
      expect(state.stamps).toHaveLength(0);
      expect(state.selectedStamp).toBeNull();
      expect(state.totalStamps).toBe(0);
    });
  });

  describe('selectors', () => {
    const mockState: RootState = {
      stamps: {
        stamps: [mockStamp, { ...mockStamp, id: '2', name: 'Another Stamp', status: 'confirmed' }],
        selectedStamp: mockStamp,
        filter: { search: 'test' },
        pagination: { page: 1, limit: 10, total: 2 },
        totalStamps: 2,
        loading: false,
        error: null
      },
      wallet: {} as any,
      transaction: {} as any,
      analytics: {} as any
    };

    it('should select stamps', () => {
      expect(selectStamps(mockState)).toEqual(mockState.stamps.stamps);
    });

    it('should select selected stamp', () => {
      expect(selectSelectedStamp(mockState)).toEqual(mockStamp);
    });

    it('should select loading state', () => {
      expect(selectStampsLoading(mockState)).toBe(false);
    });

    it('should select error state', () => {
      expect(selectStampsError(mockState)).toBeNull();
    });

    it('should select stamp by id', () => {
      expect(selectStampById(mockState, '1')).toEqual(mockStamp);
      expect(selectStampById(mockState, 'nonexistent')).toBeUndefined();
    });

    it('should select stamps count', () => {
      const count = selectStampsCount(mockState);
      expect(count.total).toBe(2);
      expect(count.pending).toBe(1);
      expect(count.confirmed).toBe(1);
      expect(count.failed).toBe(0);
    });

    it('should select filtered stamps', () => {
      const filteredStamps = selectFilteredStamps(mockState);
      // Should filter stamps containing 'test' in name or description
      expect(filteredStamps).toHaveLength(2); // Both contain 'test' in various fields
    });
  });
});