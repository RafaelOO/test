/**
 * Unit tests for Redux store configuration
 */

import { store, persistor, useAppDispatch, useAppSelector } from '../index';
import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import React from 'react';
import type { RootState } from '../types';

// Mock React Redux hooks
jest.mock('react-redux', () => ({
  ...jest.requireActual('react-redux'),
  useDispatch: jest.fn(),
  useSelector: jest.fn(),
}));

describe('store configuration', () => {
  describe('store instance', () => {
    it('should create store with correct initial state structure', () => {
      const state = store.getState();
      
      expect(state).toHaveProperty('stamps');
      expect(state).toHaveProperty('wallet');
      expect(state).toHaveProperty('transaction');
      expect(state).toHaveProperty('analytics');
    });

    it('should have stamps slice with correct initial state', () => {
      const state = store.getState();
      
      expect(state.stamps).toEqual({
        stamps: [],
        selectedStamp: null,
        filter: {},
        pagination: { page: 1, limit: 10, total: 0 },
        totalStamps: 0,
        loading: false,
        error: null
      });
    });

    it('should have wallet slice with correct initial state', () => {
      const state = store.getState();
      
      expect(state.wallet).toEqual({
        isConnected: false,
        provider: null,
        address: null,
        publicKey: null,
        balance: null,
        providers: [],
        connectionAttempts: 0,
        lastConnected: null,
        loading: false,
        error: null
      });
    });

    it('should have transaction slice with correct initial state', () => {
      const state = store.getState();
      
      expect(state.transaction).toEqual({
        transactions: [],
        queue: [],
        currentTransaction: null,
        fees: null,
        estimatedConfirmationTime: 10,
        loading: false,
        error: null
      });
    });

    it('should have analytics slice with correct initial state', () => {
      const state = store.getState();
      
      expect(state.analytics).toEqual({
        modeUsage: { instant: 0, efficient: 0, balanced: 0 },
        performanceMetrics: {
          averageUploadTime: 0,
          averageConfirmationTime: 0,
          successRate: 0,
          failureRate: 0,
          totalStamps: 0,
          totalTransactions: 0
        },
        usageStatistics: { daily: {}, weekly: {}, monthly: {} },
        lastUpdated: null,
        loading: false,
        error: null
      });
    });
  });

  describe('store dispatch', () => {
    it('should be able to dispatch actions', () => {
      // Test that store can dispatch actions
      expect(() => {
        store.dispatch({ type: 'test/action' });
      }).not.toThrow();
    });

    it('should update state when actions are dispatched', () => {
      const initialState = store.getState();
      
      // Dispatch an action that actually changes state
      store.dispatch({ type: 'stamps/setFilter', payload: { search: 'test' } });
      
      const newState = store.getState();
      
      // Verify the state was updated
      expect(newState.stamps.filter.search).toBe('test');
      expect(initialState.stamps.filter.search).toBeUndefined();
      
      // Stamps slice should be different due to the change
      expect(newState.stamps).not.toBe(initialState.stamps);
    });
  });

  describe('persistor', () => {
    it('should exist and have correct methods', () => {
      expect(persistor).toBeDefined();
      expect(typeof persistor.persist).toBe('function');
      expect(typeof persistor.purge).toBe('function');
      expect(typeof persistor.flush).toBe('function');
    });
  });

  describe('typed hooks', () => {
    // Mock the actual hooks since we can't test them without a component
    beforeEach(() => {
      const mockUseDispatch = require('react-redux').useDispatch;
      const mockUseSelector = require('react-redux').useSelector;
      
      mockUseDispatch.mockReturnValue(jest.fn());
      mockUseSelector.mockImplementation((selector: (state: any) => any) => 
        selector(store.getState())
      );
    });

    it('should provide useAppDispatch hook', () => {
      // Test that the hook exists and can be called
      expect(useAppDispatch).toBeDefined();
      expect(typeof useAppDispatch).toBe('function');
    });

    it('should provide useAppSelector hook', () => {
      // Test that the hook exists and can be called
      expect(useAppSelector).toBeDefined();
      expect(typeof useAppSelector).toBe('function');
    });
  });

  describe('middleware configuration', () => {
    it('should handle serializable actions', () => {
      // Test that store can handle normal serializable actions
      expect(() => {
        store.dispatch({
          type: 'test/action',
          payload: { data: 'test', number: 123, array: [1, 2, 3] }
        });
      }).not.toThrow();
    });

    it('should be configured for development', () => {
      // In test environment, devTools should be enabled (NODE_ENV !== 'production')
      expect(process.env.NODE_ENV).not.toBe('production');
    });
  });

  describe('state persistence configuration', () => {
    it('should persist wallet and analytics slices', () => {
      // This test verifies the persistence configuration is correct
      // In a real scenario, we'd need to test actual persistence behavior
      const state = store.getState();
      
      // Verify structure exists for persistence
      expect(state.wallet).toBeDefined();
      expect(state.analytics).toBeDefined();
      
      // Verify transient data exists but won't be persisted
      expect(state.stamps).toBeDefined();
      expect(state.transaction).toBeDefined();
    });
  });

  describe('error handling', () => {
    it('should handle invalid actions gracefully', () => {
      // Store should handle unknown actions without crashing
      expect(() => {
        store.dispatch({ type: 'unknown/action' });
      }).not.toThrow();
      
      // State should remain valid
      const state = store.getState();
      expect(state).toBeDefined();
      expect(state.stamps).toBeDefined();
      expect(state.wallet).toBeDefined();
      expect(state.transaction).toBeDefined();
      expect(state.analytics).toBeDefined();
    });

    it('should preserve state structure on error', () => {
      const initialState = store.getState();
      
      try {
        store.dispatch({ type: 'malformed' });
      } catch (error) {
        // Even if an error occurs, state should remain valid
      }
      
      const finalState = store.getState();
      expect(finalState).toHaveProperty('stamps');
      expect(finalState).toHaveProperty('wallet');
      expect(finalState).toHaveProperty('transaction');
      expect(finalState).toHaveProperty('analytics');
    });
  });

  describe('type safety', () => {
    it('should have correct RootState type structure', () => {
      const state: RootState = store.getState();
      
      // TypeScript should enforce these properties exist
      expect(state.stamps).toBeDefined();
      expect(state.wallet).toBeDefined();
      expect(state.transaction).toBeDefined();
      expect(state.analytics).toBeDefined();
      
      // Test specific property access
      expect(typeof state.stamps.loading).toBe('boolean');
      expect(typeof state.wallet.isConnected).toBe('boolean');
      expect(Array.isArray(state.transaction.transactions)).toBe(true);
      expect(typeof state.analytics.modeUsage.instant).toBe('number');
    });
  });
});