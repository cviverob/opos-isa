import { render, screen } from '@testing-library/preact';
import { App } from '../src/ui/App';
import { config } from '../src/config';

describe('scaffold', () => {
  it('renders the app title', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: config.title })).toBeInTheDocument();
  });

  it('has fake-indexeddb available', () => {
    expect(typeof indexedDB.open).toBe('function');
  });
});
