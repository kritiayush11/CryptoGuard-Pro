import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TextProcessor } from '../TextProcessor';

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn().mockResolvedValue(undefined),
    readText: jest.fn().mockResolvedValue('pasted text from clipboard'),
  },
});

const mockProps = {
  mode: 'encrypt' as const,
  inputText: '',
  onInputChange: jest.fn(),
  outputText: '',
  onProcess: jest.fn(),
  isProcessing: false,
  disabled: false,
};

describe('TextProcessor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders text processor interface for encryption mode', () => {
    render(<TextProcessor {...mockProps} />);

    expect(screen.getByText('Text Encryption')).toBeInTheDocument();
    expect(screen.getByText('Plain Text')).toBeInTheDocument();
    expect(screen.getByText('Encrypted Text')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter text to encrypt...')).toBeInTheDocument();
    expect(screen.getByText('Encrypt Text')).toBeInTheDocument();
  });

  it('renders text processor interface for decryption mode', () => {
    render(<TextProcessor {...mockProps} mode="decrypt" />);

    expect(screen.getByText('Text Decryption')).toBeInTheDocument();
    expect(screen.getByText('Encrypted Text')).toBeInTheDocument();
    expect(screen.getByText('Decrypted Text')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter encrypted text to decrypt...')).toBeInTheDocument();
    expect(screen.getByText('Decrypt Text')).toBeInTheDocument();
  });

  it('calls onInputChange when text is entered', async () => {
    const user = userEvent.setup();
    render(<TextProcessor {...mockProps} />);

    const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
    await user.type(textInput, 'Hello, World!');

    expect(mockProps.onInputChange).toHaveBeenCalledWith('Hello, World!');
  });

  it('calls onProcess when encrypt button is clicked', async () => {
    const user = userEvent.setup();
    render(<TextProcessor {...mockProps} inputText="test text" />);

    const encryptButton = screen.getByText('Encrypt Text');
    await user.click(encryptButton);

    expect(mockProps.onProcess).toHaveBeenCalled();
  });

  it('calls onProcess when Ctrl+Enter is pressed', async () => {
    const user = userEvent.setup();
    render(<TextProcessor {...mockProps} inputText="test text" />);

    const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
    await user.type(textInput, '{Control>}{Enter}{/Control}');

    expect(mockProps.onProcess).toHaveBeenCalled();
  });

  it('disables encrypt button when disabled prop is true', () => {
    render(<TextProcessor {...mockProps} disabled={true} inputText="test text" />);

    const encryptButton = screen.getByText('Encrypt Text');
    expect(encryptButton).toBeDisabled();
  });

  it('disables encrypt button when no input text', () => {
    render(<TextProcessor {...mockProps} inputText="" />);

    const encryptButton = screen.getByText('Encrypt Text');
    expect(encryptButton).toBeDisabled();
  });

  it('shows processing state when isProcessing is true', () => {
    render(<TextProcessor {...mockProps} isProcessing={true} />);

    expect(screen.getByText('Encrypting...')).toBeInTheDocument();
    expect(screen.getByText('Processing your encryption request...')).toBeInTheDocument();
  });

  it('shows decrypting state in decrypt mode', () => {
    render(<TextProcessor {...mockProps} mode="decrypt" isProcessing={true} />);

    expect(screen.getByText('Decrypting...')).toBeInTheDocument();
    expect(screen.getByText('Processing your decryption request...')).toBeInTheDocument();
  });

  it('displays text statistics for input text', () => {
    const inputText = 'Hello, World! This is a test.';
    render(<TextProcessor {...mockProps} inputText={inputText} />);

    expect(screen.getByText('29 chars')).toBeInTheDocument();
    expect(screen.getByText('6 words')).toBeInTheDocument();
    expect(screen.getByText('1 lines')).toBeInTheDocument();
    expect(screen.getByText('29 bytes')).toBeInTheDocument();
  });

  it('displays text statistics for output text', () => {
    const outputText = 'encrypted-output-text';
    render(<TextProcessor {...mockProps} outputText={outputText} />);

    expect(screen.getByText('21 chars')).toBeInTheDocument();
  });

  it('shows sample texts dropdown in encrypt mode', async () => {
    const user = userEvent.setup();
    render(<TextProcessor {...mockProps} />);

    const samplesButton = screen.getByText('📝 Samples');
    await user.click(samplesButton);

    expect(screen.getByText('Simple Text')).toBeInTheDocument();
    expect(screen.getByText('Lorem Ipsum')).toBeInTheDocument();
    expect(screen.getByText('JSON Data')).toBeInTheDocument();
    expect(screen.getByText('Sensitive Data')).toBeInTheDocument();
  });

  it('does not show samples button in decrypt mode', () => {
    render(<TextProcessor {...mockProps} mode="decrypt" />);

    expect(screen.queryByText('📝 Samples')).not.toBeInTheDocument();
  });

  it('selects sample text when clicked', async () => {
    const user = userEvent.setup();
    render(<TextProcessor {...mockProps} />);

    const samplesButton = screen.getByText('📝 Samples');
    await user.click(samplesButton);

    const simpleTextSample = screen.getByText('Simple Text');
    await user.click(simpleTextSample);

    expect(mockProps.onInputChange).toHaveBeenCalledWith(
      'Hello, World! This is a test message for encryption.'
    );
  });

  it('copies input text to clipboard when copy button is clicked', async () => {
    const user = userEvent.setup();
    render(<TextProcessor {...mockProps} inputText="test input" />);

    const copyButton = screen.getByTitle('Copy input');
    await user.click(copyButton);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('test input');
  });

  it('copies output text to clipboard when copy button is clicked', async () => {
    const user = userEvent.setup();
    render(<TextProcessor {...mockProps} outputText="test output" />);

    const copyButton = screen.getByTitle('Copy output');
    await user.click(copyButton);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('test output');
  });

  it('pastes text from clipboard when paste button is clicked', async () => {
    const user = userEvent.setup();
    render(<TextProcessor {...mockProps} />);

    const pasteButton = screen.getByText('📋 Paste');
    await user.click(pasteButton);

    expect(navigator.clipboard.readText).toHaveBeenCalled();
    expect(mockProps.onInputChange).toHaveBeenCalledWith('pasted text from clipboard');
  });

  it('uses output as input when button is clicked', async () => {
    const user = userEvent.setup();
    render(<TextProcessor {...mockProps} outputText="output text" />);

    const useAsInputButton = screen.getByTitle('Use output as input');
    await user.click(useAsInputButton);

    expect(mockProps.onInputChange).toHaveBeenCalledWith('output text');
  });

  it('shows help text when disabled', () => {
    render(<TextProcessor {...mockProps} disabled={true} />);

    expect(
      screen.getByText('Please select an algorithm and provide a key to continue')
    ).toBeInTheDocument();
  });

  it('shows keyboard shortcut tip', () => {
    render(<TextProcessor {...mockProps} />);

    expect(screen.getByText('Tip: Press Ctrl+Enter to encrypt')).toBeInTheDocument();
  });

  it('shows correct keyboard shortcut tip for decrypt mode', () => {
    render(<TextProcessor {...mockProps} mode="decrypt" />);

    expect(screen.getByText('Tip: Press Ctrl+Enter to decrypt')).toBeInTheDocument();
  });

  it('handles multiline text correctly', () => {
    const multilineText = 'Line 1\nLine 2\nLine 3';
    render(<TextProcessor {...mockProps} inputText={multilineText} />);

    expect(screen.getByText('3 lines')).toBeInTheDocument();
  });

  it('handles empty text statistics correctly', () => {
    render(<TextProcessor {...mockProps} inputText="" />);

    // Should not show statistics for empty text
    expect(screen.queryByText('0 chars')).not.toBeInTheDocument();
  });

  it('shows copy success state', async () => {
    const user = userEvent.setup();
    render(<TextProcessor {...mockProps} inputText="test" />);

    const copyButton = screen.getByTitle('Copy input');
    await user.click(copyButton);

    expect(screen.getByText('✓ Copied')).toBeInTheDocument();
  });

  it('handles paste error gracefully', async () => {
    const user = userEvent.setup();
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    // Mock clipboard to reject
    (navigator.clipboard.readText as jest.Mock).mockRejectedValue(new Error('Paste failed'));

    render(<TextProcessor {...mockProps} />);

    const pasteButton = screen.getByText('📋 Paste');
    await user.click(pasteButton);

    expect(consoleSpy).toHaveBeenCalledWith('Failed to paste:', expect.any(Error));

    consoleSpy.mockRestore();
  });

  it('handles copy error gracefully', async () => {
    const user = userEvent.setup();
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    // Mock clipboard to reject
    (navigator.clipboard.writeText as jest.Mock).mockRejectedValue(new Error('Copy failed'));

    render(<TextProcessor {...mockProps} inputText="test" />);

    const copyButton = screen.getByTitle('Copy input');
    await user.click(copyButton);

    expect(consoleSpy).toHaveBeenCalledWith('Failed to copy:', expect.any(Error));

    consoleSpy.mockRestore();
  });

  it('shows pasting state during paste operation', async () => {
    const user = userEvent.setup();

    // Mock a slow paste operation
    (navigator.clipboard.readText as jest.Mock).mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve('pasted text'), 100))
    );

    render(<TextProcessor {...mockProps} />);

    const pasteButton = screen.getByText('📋 Paste');
    await user.click(pasteButton);

    expect(screen.getByText('Pasting...')).toBeInTheDocument();
  });
});
