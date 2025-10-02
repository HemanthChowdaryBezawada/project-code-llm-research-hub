import * as vscode from 'vscode';
import * as path from 'path';
import { AIAgentService } from '../services/aiAgentService';

interface WebviewMessage {
    type: string;
    data: any;
}

export class AIAgentWebviewProvider implements vscode.WebviewViewProvider {
    public static readonly viewType = 'aiAgentView';
    
    private _view?: vscode.WebviewView;
    private _panel?: vscode.WebviewPanel;
    private _context: vscode.ExtensionContext;
    private _aiService: AIAgentService;

    constructor(context: vscode.ExtensionContext, aiService: AIAgentService) {
        this._context = context;
        this._aiService = aiService;
    }

    public resolveWebviewView(
        webviewView: vscode.WebviewView,
        context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken,
    ) {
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
        webviewView.webview.onDidReceiveMessage(async (message: WebviewMessage) => {
            await this._handleWebviewMessage(message);
        });

        // Handle webview visibility changes
        webviewView.onDidChangeVisibility(() => {
            console.log('Webview visibility changed:', webviewView.visible);
        });
    }

    public createOrShowWebview() {
        if (this._panel) {
            this._panel.reveal();
        } else if (this._view) {
            this._view.show?.(true);
        } else {
            // Create a new webview panel
            this._panel = vscode.window.createWebviewPanel(
                'aiAgentPanel',
                'AI Agent',
                vscode.ViewColumn.One,
                {
                    enableScripts: true,
                    localResourceRoots: [this._context.extensionUri]
                }
            );

            this._panel.webview.html = this._getHtmlForWebview(this._panel.webview);

            this._panel.webview.onDidReceiveMessage(async (message: WebviewMessage) => {
                await this._handleWebviewMessage(message);
            });

            // Clean up panel reference when disposed
            this._panel.onDidDispose(() => {
                this._panel = undefined;
            });
        }
    }

    public postMessageToWebview(message: WebviewMessage): void {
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

    public isWebviewVisible(): boolean {
        return (this._view?.visible ?? false) || (this._panel !== undefined);
    }

    private async _handleWebviewMessage(message: WebviewMessage): Promise<void> {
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
            case 'getCompletionSettings':
                console.log('Processing getCompletionSettings');
                this._handleGetCompletionSettings();
                break;
            case 'updateCompletionSettings':
                console.log('Processing updateCompletionSettings with data:', JSON.stringify(message.data));
                this._handleUpdateCompletionSettings(message.data);
                break;
            default:
                console.warn('Unknown message type:', message.type);
        }
    }

    private async _handleSendMessage(data: { message: string; context?: string }): Promise<void> {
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
        } catch (error) {
            console.error('Error in _handleSendMessage:', error);
            this.postMessageToWebview({
                type: 'error',
                data: { 
                    message: `Error: ${error}`,
                    timestamp: Date.now()
                }
            });
        } finally {
            // Hide loading state
            console.log('Sending loading false to webview');
            this.postMessageToWebview({
                type: 'loading',
                data: { isLoading: false }
            });
        }
    }

    private async _handleTestConnection(): Promise<void> {
        try {
            const isConnected = await this._aiService.testConnection();
            this.postMessageToWebview({
                type: 'connectionStatus',
                data: { isConnected }
            });
        } catch (error) {
            this.postMessageToWebview({
                type: 'connectionStatus',
                data: { isConnected: false, error: `${error}` }
            });
        }
    }

    private async _handleGetModels(): Promise<void> {
        try {
            const models = await this._aiService.getAvailableModels();
            this.postMessageToWebview({
                type: 'modelsResponse',
                data: { models }
            });
        } catch (error) {
            this.postMessageToWebview({
                type: 'error',
                data: { message: `Failed to get models: ${error}` }
            });
        }
    }

    private _handleUpdateConfig(data: { backendUrl?: string; timeout?: number; apiKey?: string }): void {
        try {
            this._aiService.updateConfig(data);
            this.postMessageToWebview({
                type: 'configUpdated',
                data: { success: true }
            });
        } catch (error) {
            this.postMessageToWebview({
                type: 'error',
                data: { message: `Failed to update config: ${error}` }
            });
        }
    }

    private _handleGetCompletionSettings(): void {
        try {
            const config = vscode.workspace.getConfiguration('aiAgent');
            const settings = {
                enabled: config.get<boolean>('completion.enabled', true),
                maxSuggestions: config.get<number>('completion.maxSuggestions', 3),
                temperature: config.get<number>('completion.temperature', 0.2),
                timeout: config.get<number>('completion.timeout', 5000),
                triggerCharacters: config.get<string[]>('completion.triggerCharacters', ['.', '(', '[', '{', ' ']),
                useContext: config.get<boolean>('completion.useContext', true),
                supportedLanguages: config.get<string[]>('completion.supportedLanguages', [
                    'python', 'javascript', 'typescript', 'java', 'csharp', 'cpp', 'c', 'go', 'rust'
                ])
            };

            this.postMessageToWebview({
                type: 'completionSettings',
                data: { settings }
            });
        } catch (error) {
            this.postMessageToWebview({
                type: 'error',
                data: { message: `Failed to get completion settings: ${error}` }
            });
        }
    }

    private _handleUpdateCompletionSettings(data: any): void {
        try {
            const config = vscode.workspace.getConfiguration('aiAgent');
            
            // Update each setting if provided
            if (data.enabled !== undefined) {
                config.update('completion.enabled', data.enabled, vscode.ConfigurationTarget.Global);
            }
            if (data.maxSuggestions !== undefined) {
                config.update('completion.maxSuggestions', data.maxSuggestions, vscode.ConfigurationTarget.Global);
            }
            if (data.temperature !== undefined) {
                config.update('completion.temperature', data.temperature, vscode.ConfigurationTarget.Global);
            }
            if (data.timeout !== undefined) {
                config.update('completion.timeout', data.timeout, vscode.ConfigurationTarget.Global);
            }
            if (data.triggerCharacters !== undefined) {
                config.update('completion.triggerCharacters', data.triggerCharacters, vscode.ConfigurationTarget.Global);
            }
            if (data.useContext !== undefined) {
                config.update('completion.useContext', data.useContext, vscode.ConfigurationTarget.Global);
            }

            this.postMessageToWebview({
                type: 'completionSettingsUpdated',
                data: { success: true }
            });
        } catch (error) {
            this.postMessageToWebview({
                type: 'error',
                data: { message: `Failed to update completion settings: ${error}` }
            });
        }
    }

    private _getHtmlForWebview(webview: vscode.Webview): string {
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
                            <summary>Server Configuration</summary>
                            <div class="config-form">
                                <label for="backendUrl">Backend URL:</label>
                                <input type="text" id="backendUrl" placeholder="http://localhost:3001" />
                                
                                <label for="apiKey">API Key (optional):</label>
                                <input type="password" id="apiKey" placeholder="Enter API key" />
                                
                                <button id="updateConfig" class="btn-secondary">Update Config</button>
                                <button id="testConnection" class="btn-secondary">Test Connection</button>
                            </div>
                        </details>
                        
                        <details>
                            <summary>Code Completion Settings</summary>
                            <div class="config-form">
                                <label for="completionEnabled">
                                    <input type="checkbox" id="completionEnabled" />
                                    Enable AI Code Completion
                                </label>
                                
                                <label for="maxSuggestions">Max Suggestions:</label>
                                <input type="number" id="maxSuggestions" min="1" max="10" value="3" />
                                
                                <label for="temperature">Creativity (0-1):</label>
                                <input type="range" id="temperature" min="0" max="1" step="0.1" value="0.2" />
                                <span id="temperatureValue">0.2</span>
                                
                                <label for="useContext">
                                    <input type="checkbox" id="useContext" checked />
                                    Use Code Context
                                </label>
                                
                                <button id="updateCompletionSettings" class="btn-secondary">Update Completion Settings</button>
                                <button id="getCompletionSettings" class="btn-secondary">Load Settings</button>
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

    private _getNonce(): string {
        let text = '';
        const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        for (let i = 0; i < 32; i++) {
            text += possible.charAt(Math.floor(Math.random() * possible.length));
        }
        return text;
    }
}