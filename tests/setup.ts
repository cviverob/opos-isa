import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

// Default to "installed" so the install guide doesn't cover other screens; tests/installGuide.test.tsx overrides it.
Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
