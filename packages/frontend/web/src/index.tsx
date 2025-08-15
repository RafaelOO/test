import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import reportWebVitals from './reportWebVitals';

// Setup API interceptor and mock wallet providers BEFORE importing App
// This ensures everything is configured when React components initialize
async function initializeApp() {
  // Initialize API interceptor first
  await import('./services/api.interceptor');
  console.log('API interceptor initialized');
  
  // In development, set up mock wallet providers
  if (process.env.NODE_ENV === 'development') {
    const { setupMockWalletProviders } = await import('./utils/mockWalletProviders');
    setupMockWalletProviders();
    console.log('Mock providers initialized before React render');
  }
  
  // Now import and render the App
  const { default: App } = await import('./App');
  
  const root = ReactDOM.createRoot(
    document.getElementById('root') as HTMLElement
  );
  
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

// Initialize the app
initializeApp();

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
