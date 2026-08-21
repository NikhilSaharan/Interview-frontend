/**
 * Global application constants and supported programming languages.
 */
export const SUPPORTED_LANGUAGES = [
  { id: 'C++', label: 'C++', extension: 'cpp' },
  { id: 'Java', label: 'Java', extension: 'java' },
  { id: 'Python', label: 'Python', extension: 'py' },
  { id: 'JavaScript', label: 'JavaScript', extension: 'js' },
  { id: 'TypeScript', label: 'TypeScript', extension: 'ts' },
  { id: 'C#', label: 'C#', extension: 'cs' },
  { id: 'Go', label: 'Go', extension: 'go' },
  { id: 'Rust', label: 'Rust', extension: 'rs' },
  { id: 'SQL', label: 'SQL', extension: 'sql' }
];

export const STORAGE_KEYS = {
  SELECTED_LANGUAGE: 'nijex_selected_language',
  ACTIVE_SESSION_ID: 'nijex_active_session_id',
  THEME_MODE: 'nijex_theme_mode'
};
