/**
 * MSW server configuration for integration tests
 * Sets up mock GitHub API responses
 * 
 * Usage in tests:
 * import '../setup';
 * 
 * This will automatically configure MSW for all integration tests
 */

import { setupServer } from "msw/node";
import { githubHandlers } from "../fixtures/github-responses";

/**
 * Create MSW server with GitHub API handlers
 */
export const server = setupServer(...githubHandlers);

/**
 * Setup functions to be called in test files
 * Import these in your test setup (e.g., jest.setup.ts or vitest.setup.ts)
 */
export function setupMSW() {
  // Start server before all tests
  beforeAll(() => {
    server.listen({ onUnhandledRequest: "warn" });
  });

  // Reset handlers after each test
  afterEach(() => {
    server.resetHandlers();
  });

  // Close server after all tests
  afterAll(() => {
    server.close();
  });
}
