/**
 * Centralized environment configuration for Nijex AI.
 */
export const ENV = {
  API_BASE_URL: import.meta.env.VITE_API_URL || 'http://localhost:5059/nijex/chat',
  IS_PRODUCTION: import.meta.env.PROD,
  IS_DEVELOPMENT: import.meta.env.DEV,
  APP_NAME: 'Nijex AI',
  APP_VERSION: '1.0.0'
};
