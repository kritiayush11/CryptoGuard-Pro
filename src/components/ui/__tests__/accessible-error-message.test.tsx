import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AccessibleErrorMessage, FieldError, FormErrorSummary } from '../accessible-error-message';

// Mock the useScreenReader hook
jest.mock('@/lib/hooks/useAccessibility', () => ({
  useScreenReader: () => ({
    announce: jest.fn(),
  }),
}));

describe('AccessibleErrorMessage', () => {
  it('should render error message with correct ARIA attributes', () => {
    render(
      <AccessibleErrorMessage
        message="This is an error message"
        severity="error"
        fieldId="test-field"
      />
    );

    const errorElement = screen.getByRole('alert');
    expect(errorElement).toBeInTheDocument();
    expect(errorElement).toHaveAttribute('aria-live', 'assertive');
    expect(errorElement).toHaveAttribute('aria-atomic', 'true');
    expect(errorElement).toHaveAttribute('id', 'test-field-error');
    expect(screen.getByText('This is an error message')).toBeInTheDocument();
  });

  it('should render warning message with correct styling', () => {
    render(<AccessibleErrorMessage message="This is a warning" severity="warning" />);

    const warningElement = screen.getByRole('alert');
    expect(warningElement).toHaveClass('text-yellow-600');
    expect(screen.getByText('This is a warning')).toBeInTheDocument();
  });

  it('should render info message with status role', () => {
    render(<AccessibleErrorMessage message="This is information" severity="info" />);

    const infoElement = screen.getByRole('status');
    expect(infoElement).toBeInTheDocument();
    expect(infoElement).toHaveAttribute('aria-live', 'polite');
  });

  it('should render success message with correct styling', () => {
    render(<AccessibleErrorMessage message="Success!" severity="success" />);

    const successElement = screen.getByRole('status');
    expect(successElement).toHaveClass('text-green-600');
    expect(screen.getByText('Success!')).toBeInTheDocument();
  });

  it('should show dismiss button when onDismiss is provided', async () => {
    const user = userEvent.setup();
    const mockDismiss = jest.fn();

    render(<AccessibleErrorMessage message="Dismissible message" onDismiss={mockDismiss} />);

    const dismissButton = screen.getByRole('button', { name: /dismiss error/i });
    expect(dismissButton).toBeInTheDocument();

    await user.click(dismissButton);
    expect(mockDismiss).toHaveBeenCalledTimes(1);
  });

  it('should auto-dismiss non-persistent non-error messages', async () => {
    jest.useFakeTimers();
    const mockDismiss = jest.fn();

    render(
      <AccessibleErrorMessage
        message="Auto-dismiss message"
        severity="info"
        onDismiss={mockDismiss}
        persistent={false}
      />
    );

    // Fast-forward time
    jest.advanceTimersByTime(5000);

    await waitFor(() => {
      expect(mockDismiss).toHaveBeenCalledTimes(1);
    });

    jest.useRealTimers();
  });

  it('should not auto-dismiss error messages', async () => {
    jest.useFakeTimers();
    const mockDismiss = jest.fn();

    render(
      <AccessibleErrorMessage
        message="Error message"
        severity="error"
        onDismiss={mockDismiss}
        persistent={false}
      />
    );

    jest.advanceTimersByTime(5000);

    expect(mockDismiss).not.toHaveBeenCalled();

    jest.useRealTimers();
  });

  it('should not render when message is empty', () => {
    const { container } = render(<AccessibleErrorMessage message="" />);

    expect(container.firstChild).toBeNull();
  });
});

describe('FieldError', () => {
  it('should render field error with correct ID', () => {
    render(<FieldError error="Field is required" fieldId="username" />);

    const errorElement = screen.getByRole('alert');
    expect(errorElement).toHaveAttribute('id', 'username-error');
    expect(screen.getByText('Field is required')).toBeInTheDocument();
  });

  it('should not render when error is empty', () => {
    const { container } = render(<FieldError error="" fieldId="username" />);

    expect(container.firstChild).toBeNull();
  });
});

describe('FormErrorSummary', () => {
  it('should render error summary with multiple errors', () => {
    const errors = {
      username: 'Username is required',
      email: 'Email is invalid',
      password: 'Password is too short',
    };

    render(<FormErrorSummary errors={errors} />);

    const summaryElement = screen.getByRole('alert');
    expect(summaryElement).toBeInTheDocument();
    expect(screen.getByText('Please correct the following errors:')).toBeInTheDocument();

    expect(screen.getByText('Username is required')).toBeInTheDocument();
    expect(screen.getByText('Email is invalid')).toBeInTheDocument();
    expect(screen.getByText('Password is too short')).toBeInTheDocument();
  });

  it('should render custom title', () => {
    const errors = { field: 'Error message' };

    render(<FormErrorSummary errors={errors} title="Custom error title" />);

    expect(screen.getByText('Custom error title')).toBeInTheDocument();
  });

  it('should not render when no errors exist', () => {
    const { container } = render(<FormErrorSummary errors={{}} />);
    expect(container.firstChild).toBeNull();
  });

  it('should not render when all errors are empty', () => {
    const errors = {
      field1: '',
      field2: '',
    };

    const { container } = render(<FormErrorSummary errors={errors} />);
    expect(container.firstChild).toBeNull();
  });

  it('should handle click on error links', async () => {
    const user = userEvent.setup();

    // Create a mock field element
    const mockField = document.createElement('input');
    mockField.id = 'username';
    const mockFocus = jest.fn();
    const mockScrollIntoView = jest.fn();
    Object.defineProperty(mockField, 'focus', { value: mockFocus });
    Object.defineProperty(mockField, 'scrollIntoView', { value: mockScrollIntoView });
    document.body.appendChild(mockField);

    const errors = { username: 'Username is required' };

    render(<FormErrorSummary errors={errors} />);

    const errorLink = screen.getByRole('link', { name: 'Username is required' });
    await user.click(errorLink);

    expect(mockFocus).toHaveBeenCalled();
    expect(mockScrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'center',
    });

    document.body.removeChild(mockField);
  });
});
