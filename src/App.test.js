import { render, screen } from '@testing-library/react';
import App from './App';

test('shows the login screen when signed out', () => {
  render(<App />);
  expect(screen.getByText(/sign in/i)).toBeInTheDocument();
});
