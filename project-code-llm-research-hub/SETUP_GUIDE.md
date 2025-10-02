# VS Code AI Code Completion Extension - Setup Guide

This guide will help you set up and test the complete Qwen AI Code Completion extension with both chat functionality and real-time code completion.

## 🚀 Quick Start

### Prerequisites

- **Node.js** (v16 or higher) - For the extension and example backend
- **Python** (v3.8 or higher) - For the Qwen AI backend
- **VS Code** (v1.74.0 or higher)
- **Git** for cloning and version control

### System Requirements

- **RAM**: Minimum 8GB (16GB+ recommended for better model performance)
- **Storage**: At least 10GB free space for model downloads
- **GPU**: Optional but recommended (NVIDIA GPU with CUDA for faster inference)

## 📋 Step-by-Step Setup

### 1. Install Extension Dependencies

```bash
# Navigate to the project directory
cd "C:\Users\heman\Documents\LLM Agent IDE Integration\project-code-llm-research-hub"

# Install extension dependencies
npm install

# Compile TypeScript
npm run compile
```

### 2. Set Up Qwen AI Python Backend

```bash
# Navigate to the Python backend directory
cd qwen-backend

# Create a virtual environment (recommended)
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Install Python dependencies
python setup.py
# Or manually:
pip install -r requirements.txt
```

### 3. Test the Python Backend

```bash
# Start the Qwen AI backend server
python server.py
```

The server will start on `http://localhost:3001` and begin loading the Qwen model. **Note**: The first startup may take several minutes as it downloads the model (several GB).

### 4. Test the Extension

#### Option A: Extension Development Host (Recommended for Development)

1. Open the project folder in VS Code
2. Press `F5` to launch the Extension Development Host
3. In the new VS Code window, the extension will be automatically activated

#### Option B: Package and Install

```bash
# Install VS Code Extension CLI (if not already installed)
npm install -g @vscode/vsce

# Package the extension
vsce package

# Install the generated .vsix file
code --install-extension ai-agent-extension-0.1.0.vsix
```

## 🧪 Testing Features

### Chat Interface

1. **Open the AI Panel**:
   - Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac)
   - Type "AI Agent: Open AI Panel"
   - Or look for the "AI Agent" view in the Explorer panel

2. **Configure Backend URL**:
   - In the AI panel, expand "Server Configuration"
   - Set Backend URL to: `http://localhost:3001`
   - Click "Update Config"
   - Click "Test Connection"

3. **Test Chat**:
   - Type a message in the chat input
   - Press Enter or click Send
   - Wait for AI response (may take 10-30 seconds on first request)

### Code Completion

1. **Enable Code Completion**:
   - In the AI panel, expand "Code Completion Settings"
   - Ensure "Enable AI Code Completion" is checked
   - Click "Update Completion Settings"

2. **Test Completion**:
   - Open a Python, JavaScript, or TypeScript file
   - Start typing code
   - Trigger completion with `.`, `(`, or by typing
   - Look for AI suggestions with a lightbulb icon

3. **Code Explanation**:
   - Select some code in the editor
   - Right-click and select "Explain Selected Code"
   - Or use Command Palette: "AI Agent: Explain Selected Code"

## ⚙️ Configuration Options

### Extension Settings

Access through VS Code Settings (`Ctrl+,`) and search for "AI Agent":

#### Server Configuration
- **Backend URL**: `http://localhost:3001` (for Qwen backend) or `http://localhost:3000` (for example backend)
- **Timeout**: Request timeout in milliseconds (default: 10000)
- **API Key**: Optional authentication (leave empty for local setup)

#### Code Completion
- **Enable AI Code Completion**: Toggle AI completions on/off
- **Max Suggestions**: Number of completion suggestions (1-10)
- **Temperature**: AI creativity level (0.0-1.0)
- **Timeout**: Completion request timeout (1000-30000ms)
- **Trigger Characters**: Characters that trigger completion
- **Use Context**: Include surrounding code context
- **Supported Languages**: Languages to enable completion for

## 🐛 Troubleshooting

### Common Issues and Solutions

#### 1. Backend Connection Failed

**Symptoms**: "Cannot connect to AI backend" error

**Solutions**:
- Ensure the Python backend is running (`python server.py`)
- Check the backend URL in settings (should be `http://localhost:3001`)
- Verify no firewall is blocking the connection
- Check the AI Agent output channel for detailed errors

#### 2. Model Loading Errors

**Symptoms**: Server starts but model errors in logs

**Solutions**:
- Ensure you have enough RAM (8GB+ available)
- Check your internet connection for model download
- For GPU users: Verify CUDA installation
- Try CPU-only mode by setting `device = "cpu"` in `server.py`

#### 3. Code Completion Not Working

**Symptoms**: No AI suggestions appear

**Solutions**:
- Verify completion is enabled in extension settings
- Check if the current language is in supported languages list
- Try manually triggering with `Ctrl+Space`
- Check the backend is responding to completion requests
- Look for errors in the AI Agent output channel

#### 4. Slow Performance

**Symptoms**: Responses take very long time

**Solutions**:
- Use GPU if available (NVIDIA with CUDA)
- Reduce max_new_tokens in `server.py`
- Increase timeout settings
- Consider using a smaller model variant
- Close other memory-intensive applications

#### 5. Extension Not Activating

**Symptoms**: Commands not available

**Solutions**:
- Reload VS Code window (`Ctrl+Shift+P` → "Developer: Reload Window")
- Check for TypeScript compilation errors
- Verify extension is installed correctly
- Look for errors in Developer Tools Console (`Help` → `Toggle Developer Tools`)

### Debug Information

#### View Logs
- Open Command Palette (`Ctrl+Shift+P`)
- Run "View: Show Output"
- Select "AI Agent" from the dropdown
- Check for error messages and connection status

#### Check Extension Status
- Open Command Palette
- Run "Developer: Show Running Extensions"
- Verify "AI Agent IDE Integration" is listed and running

#### Network Testing
```bash
# Test backend health endpoint
curl http://localhost:3001/api/health

# Test chat endpoint
curl -X POST http://localhost:3001/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello, test message", "userId": "test-user"}'
```

## 🔧 Development Tips

### Modifying the Backend

1. **Model Configuration**: Edit `server.py` to change model parameters:
   ```python
   MODEL_NAME = "Qwen/Qwen3-Coder-30B-A3B-Instruct"  # Change model
   MAX_NEW_TOKENS = 100  # Adjust response length
   TEMPERATURE = 0.7     # Adjust creativity
   ```

2. **Port Configuration**: Change the port in `server.py`:
   ```python
   port = int(os.environ.get('PORT', 3001))  # Change default port
   ```

3. **Memory Optimization**: For systems with limited RAM:
   ```python
   # Use smaller model or reduce precision
   torch_dtype=torch.float32  # Instead of float16
   device_map=None            # Disable auto device mapping
   ```

### Extension Development

1. **Watch Mode**: Use `npm run watch` for automatic recompilation
2. **Debugging**: Use VS Code debugger (F5) with breakpoints
3. **Log Output**: Check both extension logs and backend logs
4. **Hot Reload**: Reload the extension development host after changes

## 📚 API Endpoints

### Qwen Backend Endpoints

- **Health Check**: `GET /api/health`
- **Chat**: `POST /api/chat`
- **Code Completion**: `POST /api/completion`
- **Models**: `GET /api/models`
- **Conversation History**: `GET /api/conversation/{userId}`

### Request Examples

#### Chat Request
```json
{
  "message": "Explain how Python decorators work",
  "context": "Optional context information",
  "userId": "user-123"
}
```

#### Completion Request
```json
{
  "code": "def fibonacci(n):\n    if n <= 1:\n        return n\n    return ",
  "position": 65,
  "language": "python",
  "context": "# Function to calculate Fibonacci numbers"
}
```

## 🎯 Performance Optimization

### For Better Speed

1. **Use GPU**: Install CUDA and PyTorch with GPU support
2. **Optimize Settings**: Lower temperature and max tokens for faster responses
3. **Context Management**: Disable context if not needed for simple completions
4. **Batch Requests**: The backend handles multiple concurrent requests

### For Lower Memory Usage

1. **Use CPU**: Set `device = "cpu"` in server configuration
2. **Smaller Model**: Consider using smaller Qwen variants
3. **Reduce Context**: Limit the context window size
4. **Clear History**: Regularly clear conversation history

## 🔄 Updates and Maintenance

### Updating the Extension

1. Pull latest changes from repository
2. Run `npm install` for new dependencies
3. Recompile with `npm run compile`
4. Reload VS Code extension

### Updating the Backend

1. Update requirements: `pip install -r requirements.txt --upgrade`
2. Update model: Delete cached model files to download latest
3. Check for API changes in Hugging Face transformers

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly using this guide
5. Submit a pull request

## 📞 Support

If you encounter issues not covered in this guide:

1. Check the [GitHub Issues](link-to-repo/issues)
2. Review the AI Agent output channel logs
3. Provide detailed error messages and system information
4. Include steps to reproduce the problem

---

**Happy Coding with AI! 🚀**