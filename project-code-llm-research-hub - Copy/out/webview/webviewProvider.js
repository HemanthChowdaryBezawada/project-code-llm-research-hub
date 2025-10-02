"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AIAgentWebviewProvider = void 0;
const vscode = require("vscode");
class AIAgentWebviewProvider {
    constructor(context, aiService) {
        this._context = context;
        this._aiService = aiService;
    }
    resolveWebviewView(webviewView, context, _token) {
        this._view = webviewView;
        webviewView.webview.options = {
            // Allow scripts in the webview
            enableScripts: true,
            enableCommandUris: true,
            localResourceRoots: [
                this._context.extensionUri
            ]
        };
        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);
        // Handle messages from the webview
        webviewView.webview.onDidReceiveMessage(async (message) => {
            await this._handleWebviewMessage(message);
        });
        // Handle webview visibility changes
        webviewView.onDidChangeVisibility(() => {
            console.log('Webview visibility changed:', webviewView.visible);
        });
    }
    createOrShowWebview() {
        if (this._panel) {
            this._panel.reveal();
        }
        else if (this._view) {
            this._view.show?.(true);
        }
        else {
            // Create a new webview panel
            this._panel = vscode.window.createWebviewPanel('aiAgentPanel', 'AI Agent', vscode.ViewColumn.One, {
                enableScripts: true,
                localResourceRoots: [this._context.extensionUri]
            });
            this._panel.webview.html = this._getHtmlForWebview(this._panel.webview);
            this._panel.webview.onDidReceiveMessage(async (message) => {
                await this._handleWebviewMessage(message);
            });
            // Clean up panel reference when disposed
            this._panel.onDidDispose(() => {
                this._panel = undefined;
            });
        }
    }
    postMessageToWebview(message) {
        console.log('postMessageToWebview called with:', JSON.stringify(message));
        if (this._view) {
            console.log('Sending message to webview view');
            this._view.webview.postMessage(message);
        }
        if (this._panel) {
            console.log('Sending message to webview panel');
            this._panel.webview.postMessage(message);
        }
        if (!this._view && !this._panel) {
            console.warn('No webview available to send message to');
        }
    }
    isWebviewVisible() {
        return (this._view?.visible ?? false) || (this._panel !== undefined);
    }
    async _handleWebviewMessage(message) {
        console.log('Received message from webview:', JSON.stringify(message));
        console.log('Message type:', message.type);
        console.log('Message data:', JSON.stringify(message.data));
        switch (message.type) {
            case 'sendMessage':
                console.log('Processing sendMessage with data:', JSON.stringify(message.data));
                await this._handleSendMessage(message.data);
                break;
            case 'testConnection':
                console.log('Processing testConnection');
                await this._handleTestConnection();
                break;
            case 'getModels':
                console.log('Processing getModels');
                await this._handleGetModels();
                break;
            case 'updateConfig':
                console.log('Processing updateConfig with data:', JSON.stringify(message.data));
                this._handleUpdateConfig(message.data);
                break;
            default:
                console.warn('Unknown message type:', message.type);
        }
    }
    async _handleSendMessage(data) {
        try {
            console.log('_handleSendMessage called with:', JSON.stringify(data));
            // Show loading state
            console.log('Sending loading state to webview');
            this.postMessageToWebview({
                type: 'loading',
                data: { isLoading: true }
            });
            console.log('Calling AI service with message:', data.message);
            const response = await this._aiService.sendMessage(data.message, data.context);
            console.log('AI service returned response:', response);
            console.log('Sending response back to webview');
            this.postMessageToWebview({
                type: 'messageResponse',
                data: {
                    userMessage: data.message,
                    aiResponse: response,
                    timestamp: Date.now()
                }
            });
        }
        catch (error) {
            console.error('Error in _handleSendMessage:', error);
            this.postMessageToWebview({
                type: 'error',
                data: {
                    message: `Error: ${error}`,
                    timestamp: Date.now()
                }
            });
        }
        finally {
            // Hide loading state
            console.log('Sending loading false to webview');
            this.postMessageToWebview({
                type: 'loading',
                data: { isLoading: false }
            });
        }
    }
    async _handleTestConnection() {
        try {
            const isConnected = await this._aiService.testConnection();
            this.postMessageToWebview({
                type: 'connectionStatus',
                data: { isConnected }
            });
        }
        catch (error) {
            this.postMessageToWebview({
                type: 'connectionStatus',
                data: { isConnected: false, error: `${error}` }
            });
        }
    }
    async _handleGetModels() {
        try {
            const models = await this._aiService.getAvailableModels();
            this.postMessageToWebview({
                type: 'modelsResponse',
                data: { models }
            });
        }
        catch (error) {
            this.postMessageToWebview({
                type: 'error',
                data: { message: `Failed to get models: ${error}` }
            });
        }
    }
    _handleUpdateConfig(data) {
        try {
            this._aiService.updateConfig(data);
            this.postMessageToWebview({
                type: 'configUpdated',
                data: { success: true }
            });
        }
        catch (error) {
            this.postMessageToWebview({
                type: 'error',
                data: { message: `Failed to update config: ${error}` }
            });
        }
    }
    _getHtmlForWebview(webview) {
        // Get the local path to main script run in the webview, then convert it to a uri we can use in the webview.
        const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this._context.extensionUri, 'src', 'webview', 'main.js'));
        const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this._context.extensionUri, 'src', 'webview', 'style.css'));
        // Use a nonce to only allow specific scripts to be run
        const nonce = this._getNonce();
        return `<!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src http://localhost:3000 http://127.0.0.1:3000; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <link href="${styleUri}" rel="stylesheet">
                <title>AI Agent</title>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h2>AI Agent Chat</h2>
                        <div class="status-bar">
                            <span id="connectionStatus" class="status-indicator">●</span>
                            <span id="statusText">Connecting...</span>
                        </div>
                    </div>

                    <div class="config-section">
                        <details>
                            <summary>Configuration</summary>
                            <div class="config-form">
                                <label for="backendUrl">Backend URL:</label>
                                <input type="text" id="backendUrl" placeholder="http://localhost:3000" />
                                
                                <label for="apiKey">API Key (optional):</label>
                                <input type="password" id="apiKey" placeholder="Enter API key" />
                                
                                <button id="updateConfig" class="btn-secondary">Update Config</button>
                                <button id="testConnection" class="btn-secondary">Test Connection</button>
                            </div>
                        </details>
                    </div>

                    <div class="chat-container">
                        <div id="chatMessages" class="chat-messages">
                            <div class="message system-message">
                                <div class="message-content">
                                    Welcome to AI Agent! Send a message to start chatting.
                                </div>
                                <div class="message-time">${new Date().toLocaleTimeString()}</div>
                            </div>
                        </div>
                    </div>

                    <div class="input-container">
                        <div class="input-wrapper">
                            <textarea id="messageInput" placeholder="Type your message here..." rows="3"></textarea>
                            <div class="input-actions">
                                <button id="sendMessage" class="btn-primary" disabled>
                                    <span class="btn-text">Send</span>
                                    <span class="loading-spinner" style="display: none;">⟳</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <script nonce="${nonce}" src="${scriptUri}"></script>
            </body>
            </html>`;
    }
    _getNonce() {
        let text = '';
        const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        for (let i = 0; i < 32; i++) {
            text += possible.charAt(Math.floor(Math.random() * possible.length));
        }
        return text;
    }
}
exports.AIAgentWebviewProvider = AIAgentWebviewProvider;
AIAgentWebviewProvider.viewType = 'aiAgentView';
//# sourceMappingURL=webviewProvider.js.map