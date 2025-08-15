/**
 * Stamps Redux Slice
 * Manages CRUD operations for stamps, filtering, and pagination
 */

import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import type { 
  StampsState, 
  Stamp, 
  StampFilter, 
  CreateStampPayload, 
  UpdateStampPayload,
  RootState 
} from '../types';

// Mock API service (replace with actual API calls)
const stampsAPI = {
  fetchStamps: async (params: { page: number; limit: number; filter: StampFilter }) => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Mock data
    const mockStamps: Stamp[] = [
      {
        id: '1',
        name: 'Art Piece 1',
        description: 'Beautiful digital art',
        imageUrl: '/images/art1.jpg',
        mimeType: 'image/jpeg',
        size: 1024000,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'confirmed',
        tags: ['art', 'digital'],
        metadata: { artist: 'John Doe' },
        txid: 'abc123',
        blockHeight: 800000
      }
    ];

    return {
      stamps: mockStamps,
      total: mockStamps.length
    };
  },

  createStamp: async (payload: CreateStampPayload): Promise<Stamp> => {
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    return {
      id: Math.random().toString(36).substr(2, 9),
      name: payload.name,
      description: payload.description,
      imageUrl: URL.createObjectURL(payload.file),
      mimeType: payload.file.type,
      size: payload.file.size,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'pending',
      tags: payload.tags,
      metadata: payload.metadata || {}
    };
  },

  updateStamp: async (payload: UpdateStampPayload): Promise<Stamp> => {
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // Mock updated stamp
    return {
      id: payload.id,
      name: payload.updates.name || 'Updated Stamp',
      description: payload.updates.description || 'Updated description',
      imageUrl: '/images/updated.jpg',
      mimeType: 'image/jpeg',
      size: 1024000,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: payload.updates.status || 'confirmed',
      tags: payload.updates.tags || [],
      metadata: payload.updates.metadata || {}
    };
  },

  deleteStamp: async (id: string): Promise<void> => {
    await new Promise(resolve => setTimeout(resolve, 300));
  }
};

// Initial state
const initialState: StampsState = {
  stamps: [],
  selectedStamp: null,
  filter: {},
  pagination: {
    page: 1,
    limit: 10,
    total: 0
  },
  totalStamps: 0,
  loading: false,
  error: null
};

// Async thunks
export const fetchStamps = createAsyncThunk(
  'stamps/fetchStamps',
  async (params: { page?: number; limit?: number } = {}, { getState }) => {
    const state = getState() as RootState;
    const { filter, pagination } = state.stamps;
    
    const response = await stampsAPI.fetchStamps({
      page: params.page || pagination.page,
      limit: params.limit || pagination.limit,
      filter
    });

    return response;
  }
);

export const createStamp = createAsyncThunk(
  'stamps/createStamp',
  async (payload: CreateStampPayload) => {
    const stamp = await stampsAPI.createStamp(payload);
    return stamp;
  }
);

export const updateStamp = createAsyncThunk(
  'stamps/updateStamp',
  async (payload: UpdateStampPayload) => {
    const stamp = await stampsAPI.updateStamp(payload);
    return stamp;
  }
);

export const deleteStamp = createAsyncThunk(
  'stamps/deleteStamp',
  async (id: string) => {
    await stampsAPI.deleteStamp(id);
    return id;
  }
);

// Create slice
const stampsSlice = createSlice({
  name: 'stamps',
  initialState,
  reducers: {
    // Synchronous actions
    setSelectedStamp: (state, action: PayloadAction<Stamp | null>) => {
      state.selectedStamp = action.payload;
    },

    setFilter: (state, action: PayloadAction<StampFilter>) => {
      state.filter = { ...state.filter, ...action.payload };
      // Reset pagination when filter changes
      state.pagination.page = 1;
    },

    clearFilter: (state) => {
      state.filter = {};
      state.pagination.page = 1;
    },

    setPagination: (state, action: PayloadAction<{ page: number; limit?: number }>) => {
      state.pagination.page = action.payload.page;
      if (action.payload.limit) {
        state.pagination.limit = action.payload.limit;
      }
    },

    clearError: (state) => {
      state.error = null;
    },

    // Optimistic updates
    updateStampOptimistically: (state, action: PayloadAction<{ id: string; updates: Partial<Stamp> }>) => {
      const index = state.stamps.findIndex(stamp => stamp.id === action.payload.id);
      if (index !== -1) {
        state.stamps[index] = { ...state.stamps[index], ...action.payload.updates };
      }
    },

    // Real-time updates from WebSocket
    stampStatusUpdated: (state, action: PayloadAction<{ id: string; status: Stamp['status']; txid?: string; blockHeight?: number }>) => {
      const index = state.stamps.findIndex(stamp => stamp.id === action.payload.id);
      if (index !== -1) {
        state.stamps[index].status = action.payload.status;
        state.stamps[index].updatedAt = new Date().toISOString();
        if (action.payload.txid) {
          state.stamps[index].txid = action.payload.txid;
        }
        if (action.payload.blockHeight) {
          state.stamps[index].blockHeight = action.payload.blockHeight;
        }
      }
    }
  },
  extraReducers: (builder) => {
    // Fetch stamps
    builder
      .addCase(fetchStamps.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchStamps.fulfilled, (state, action) => {
        state.loading = false;
        state.stamps = action.payload.stamps;
        state.totalStamps = action.payload.total;
        state.pagination.total = action.payload.total;
      })
      .addCase(fetchStamps.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch stamps';
      });

    // Create stamp
    builder
      .addCase(createStamp.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createStamp.fulfilled, (state, action) => {
        state.loading = false;
        state.stamps.unshift(action.payload);
        state.totalStamps += 1;
      })
      .addCase(createStamp.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to create stamp';
      });

    // Update stamp
    builder
      .addCase(updateStamp.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateStamp.fulfilled, (state, action) => {
        state.loading = false;
        const index = state.stamps.findIndex(stamp => stamp.id === action.payload.id);
        if (index !== -1) {
          state.stamps[index] = action.payload;
        }
        if (state.selectedStamp?.id === action.payload.id) {
          state.selectedStamp = action.payload;
        }
      })
      .addCase(updateStamp.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to update stamp';
      });

    // Delete stamp
    builder
      .addCase(deleteStamp.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteStamp.fulfilled, (state, action) => {
        state.loading = false;
        state.stamps = state.stamps.filter(stamp => stamp.id !== action.payload);
        if (state.selectedStamp?.id === action.payload) {
          state.selectedStamp = null;
        }
        state.totalStamps -= 1;
      })
      .addCase(deleteStamp.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to delete stamp';
      });
  }
});

// Export actions
export const {
  setSelectedStamp,
  setFilter,
  clearFilter,
  setPagination,
  clearError,
  updateStampOptimistically,
  stampStatusUpdated
} = stampsSlice.actions;

// Export reducer
export default stampsSlice.reducer;

// Selectors
export const selectStamps = (state: RootState) => state.stamps.stamps;
export const selectSelectedStamp = (state: RootState) => state.stamps.selectedStamp;
export const selectStampsLoading = (state: RootState) => state.stamps.loading;
export const selectStampsError = (state: RootState) => state.stamps.error;
export const selectStampsFilter = (state: RootState) => state.stamps.filter;
export const selectStampsPagination = (state: RootState) => state.stamps.pagination;
export const selectTotalStamps = (state: RootState) => state.stamps.totalStamps;

// Derived selectors
export const selectFilteredStamps = (state: RootState) => {
  const stamps = state.stamps.stamps;
  const filter = state.stamps.filter;

  let filteredStamps = stamps;

  if (filter.status) {
    filteredStamps = filteredStamps.filter(stamp => stamp.status === filter.status);
  }

  if (filter.tags && filter.tags.length > 0) {
    filteredStamps = filteredStamps.filter(stamp => 
      filter.tags!.some(tag => stamp.tags.includes(tag))
    );
  }

  if (filter.search) {
    const searchLower = filter.search.toLowerCase();
    filteredStamps = filteredStamps.filter(stamp => 
      stamp.name.toLowerCase().includes(searchLower) ||
      stamp.description.toLowerCase().includes(searchLower) ||
      stamp.tags.some(tag => tag.toLowerCase().includes(searchLower))
    );
  }

  if (filter.dateRange) {
    const start = new Date(filter.dateRange.start);
    const end = new Date(filter.dateRange.end);
    filteredStamps = filteredStamps.filter(stamp => {
      const stampDate = new Date(stamp.createdAt);
      return stampDate >= start && stampDate <= end;
    });
  }

  return filteredStamps;
};

export const selectStampById = (state: RootState, id: string) => 
  state.stamps.stamps.find(stamp => stamp.id === id);

export const selectStampsByStatus = (state: RootState, status: Stamp['status']) => 
  state.stamps.stamps.filter(stamp => stamp.status === status);

export const selectStampsCount = (state: RootState) => ({
  total: state.stamps.stamps.length,
  pending: state.stamps.stamps.filter(s => s.status === 'pending').length,
  confirmed: state.stamps.stamps.filter(s => s.status === 'confirmed').length,
  failed: state.stamps.stamps.filter(s => s.status === 'failed').length
});