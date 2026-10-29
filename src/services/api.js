/**
 * Unified API entrypoint re-exporting all domain services.
 */
export * from './chat.service.js';
export * from './session.service.js';
export * from './screen.service.js';

// Backwards compatibility aliases
export { StreamProblemAnalysis as streamAnalyzeProblem } from './chat.service.js';
export { StreamChatFollowUp as streamChatFollowUp } from './chat.service.js';
export { StreamDocumentContext as streamDocumentContext } from './chat.service.js';
export { GetSystemHealth as getHealth } from './session.service.js';
export { GetAllSessions as getSessions } from './session.service.js';
export { GetSessionDetails as getSession } from './session.service.js';
export { DeleteSession as deleteSession } from './session.service.js';

