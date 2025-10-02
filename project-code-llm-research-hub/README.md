# AI Agent VS Code Extension with Qwen AI Code Completion

A comprehensive VS Code extension that integrates Qwen AI Coder models for both interactive chat and real-time code completion. Features include AI-powered code suggestions, contextual completions, code explanation, and a full chat interface.

## Features

### 🚀 AI Code Completion
- **Real-time code suggestions** powered by Qwen AI Coder models
- **Context-aware completions** using surrounding code, imports, and function definitions
- **Multi-language support** (Python, JavaScript, TypeScript, Java, C#, Go, Rust, and more)
- **Intelligent triggering** on `.`, `(`, `[`, `{`, and other relevant characters
- **Configurable completion settings** (temperature, max suggestions, timeout)
- **Fill-in-the-middle completion** for better code generation

### 💬 AI Chat Interface
- **Interactive chat** with Qwen AI within VS Code
- **Code explanation** for selected code snippets
- **Conversation history** with context preservation
- **VS Code theme-compatible UI** with dark/light mode support

### 🔧 Advanced Features
- **Dual backend support** (Python Qwen backend + Node.js example backend)
- **Robust error handling** with detailed logging and user-friendly messages
- **Performance optimization** with request debouncing and caching
- **Configurable settings** for all aspects of AI behavior
- **Command palette integration** with multiple AI commands
- **Context menu integration** for code explanation

## Project Structure

```
project-code-llm-research-hub/
├── src/                          # Extension source code
│   ├── extension.ts              # Main extension file
│   ├── services/                 # AI and utility services
│   │   ├── aiAgentService.ts     # Chat AI communication service
│   │   ├── codeCompletionService.ts # AI code completion service
│   │   ├── codeContextService.ts # Code context extraction
│   │   └── errorHandlingService.ts # Error handling and logging
│   ├── providers/                # VS Code providers
│   │   └── aiCompletionProvider.ts # IntelliSense completion provider
│   └── webview/                  # Frontend webview files
│       ├── webviewProvider.ts    # Webview provider implementation
│       ├── style.css            # UI styles
│       └── main.js              # Frontend JavaScript
├── qwen-backend/                 # Python Qwen AI backend
│   ├── server.py                # Flask server with Qwen integration
│   ├── requirements.txt         # Python dependencies
│   └── setup.py                 # Setup script
├── example-backend/              # Example Node.js backend
│   ├── server.js                # Express.js server with mock responses
│   └── package.json             # Backend dependencies
├── package.json                 # Extension manifest
├── tsconfig.json               # TypeScript configuration
├── SETUP_GUIDE.md              # Comprehensive setup guide
└── README.md                   # This file
```

## Setup Instructions

### 1. Install Extension Dependencies

```bash
# Navigate to the main directory
cd "C:\\Users\\heman\\Documents\\LLM Agent IDE Integration\\project-code-llm-research-hub"

# Install extension dependencies
npm install
```

### 2. Set up Backend Server (Optional)

If you want to test with the example backend:

```bash
# Navigate to the backend directory
cd example-backend

# Install backend dependencies
npm install

# Start the backend server
npm start
```

The backend server will run on `http://localhost:3000` by default.

### 3. Build the Extension

```bash
# Go back to the main directory
cd ..

# Compile TypeScript
npm run compile
```

### 4. Install and Test the Extension

1. Open VS Code
2. Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac)
3. Type "Extensions: Install from VSIX" (you'll need to package first)

**Or for development:**

1. Open this project folder in VS Code
2. Press `F5` to launch Extension Development Host
3. In the new VS Code window, the extension will be activated

## Usage

### Commands

- **AI Agent: Open AI Panel** - Opens the chat interface
- **AI Agent: Send Message to AI Agent** - Quick message input

### Accessing the Chat Interface

1. Open the Command Palette (`Ctrl+Shift+P`)
2. Run "AI Agent: Open AI Panel"
3. Or look for the "AI Agent" view in the Explorer panel

### Configuration

The extension can be configured through VS Code settings:

1. Open Settings (`Ctrl+,`)
2. Search for "AI Agent"
3. Configure:
   - **Backend URL**: URL of your AI agent backend (default: `http://localhost:3000`)
   - **Timeout**: Request timeout in milliseconds (default: `10000`)
   - **API Key**: Optional API key for authentication

### Using the Chat Interface

1. **Configuration**: Click the "Configuration" dropdown to set up your backend URL and API key
2. **Test Connection**: Click "Test Connection" to verify backend connectivity
3. **Send Messages**: Type in the message input and press Enter or click Send
4. **Connection Status**: Monitor the connection indicator at the top

## Backend API

The extension expects a backend server with the following endpoints:

### Health Check
```http
GET /api/health
```

### Chat Endpoint
```http
POST /api/chat
Content-Type: application/json

{
  "message": "Hello, AI!",
  "context": "optional context",
  "userId": "user-id"
}
```

### Models Endpoint
```http
GET /api/models
```

## Development

### File Structure

- **`src/extension.ts`**: Main extension entry point, handles activation and command registration
- **`src/services/aiAgentService.ts`**: Service for communicating with the backend API
- **`src/webview/webviewProvider.ts`**: Handles webview creation and message passing
- **`src/webview/style.css`**: VS Code theme-compatible styles
- **`src/webview/main.js`**: Frontend JavaScript for user interactions

### Key Components

1. **Frontend-Backend Communication**: Messages flow from webview → extension → backend service → HTTP request
2. **State Management**: Loading states, connection status, and message history
3. **VS Code Integration**: Commands, configuration, and theme compatibility

### Building and Testing

```bash
# Compile TypeScript
npm run compile

# Watch mode for development
npm run watch

# Package extension (requires vsce)
vsce package
```

### Common Issues and Solutions

1. **Backend Connection Failed**
   - Ensure the backend server is running
   - Check the backend URL in settings
   - Verify CORS is properly configured on the backend

2. **Extension Not Activating**
   - Check the VS Code Developer Console for errors
   - Ensure all dependencies are installed
   - Verify TypeScript compilation was successful

3. **Webview Not Loading**
   - Check Content Security Policy settings
   - Verify file paths in webviewProvider.ts
   - Ensure webview resources are properly served

## Customization

### Adding New Message Types

1. Add the message type to the webview JavaScript (`main.js`)
2. Handle the message in webviewProvider.ts
3. Update the backend API if needed

### Styling

The UI uses CSS variables that automatically adapt to VS Code themes. Modify `style.css` to customize the appearance.

### Backend Integration

Replace the example backend with your actual AI service by:
1. Updating the API endpoints in `aiAgentService.ts`
2. Modifying request/response formats as needed
3. Adding authentication if required

## License

MIT License - feel free to modify and distribute.

## Support

For issues and questions, check the VS Code Developer Console and extension logs.