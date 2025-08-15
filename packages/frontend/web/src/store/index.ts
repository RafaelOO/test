/**
 * Redux Store Configuration for Universal Stamps Protocol
 * Configures store with Redux Toolkit, persistence, and middleware
 */

import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { persistStore, persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';

// Import reducers
import stampsReducer from './stamps/stampsSlice';
import walletReducer from './wallet/walletSlice';
import transactionReducer from './transaction/transactionSlice';
import analyticsReducer from './analytics/analyticsSlice';

import type { RootState } from './types';

// Define which parts of state to persist
const persistConfig = {
  key: 'root',
  storage,
  whitelist: ['wallet', 'analytics'], // Only persist wallet and analytics
  blacklist: ['stamps', 'transaction'] // Don't persist stamps and transactions (reload from API)
};

// Combine all reducers
const rootReducer = combineReducers({
  stamps: stampsReducer,
  wallet: walletReducer,
  transaction: transactionReducer,
  analytics: analyticsReducer,
});

// Create persisted reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

// Configure store
export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // Ignore these action types for redux-persist
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
        // Ignore these field paths in all actions
        ignoredActionsPaths: ['meta.arg', 'payload.timestamp'],
        // Ignore these paths in the state
        ignoredPaths: ['_persist'],
      },
      // Enable additional checks in development
      immutableCheck: {
        warnAfter: 128,
      },
      serializabilityCheck: {
        warnAfter: 128,
      },
    }),
  // Enable Redux DevTools in development
  devTools: process.env.NODE_ENV !== 'production',
});

// Create persistor
export const persistor = persistStore(store);

// Infer types from store
export type AppDispatch = typeof store.dispatch;
export type AppGetState = typeof store.getState;

// Typed hooks for use throughout the app
export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

// Export types
export type { RootState };

// Store instance for direct access (use sparingly)
export default store;