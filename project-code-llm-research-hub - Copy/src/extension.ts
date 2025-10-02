import * as vscode from 'vscode';
import { AIAgentWebviewProvider } from './webview/webviewProvider';
import { AIAgentService } from './services/aiAgentService';

let aiAgentWebviewProvider: AIAgentWebviewProvider;
let aiAgentService: AIAgentService;

export function activate(context: vscode.ExtensionContext) {
    console.log('AI Agent Extension is being activated');

    // Initialize services
    aiAgentService = new AIAgentService();
    aiAgentWebviewProvider = new AIAgentWebviewProvider(context, aiAgentService);

    // Register webview provider
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('aiAgentView', aiAgentWebviewProvider)
    );

    // Register commands
    const openPanelCommand = vscode.commands.registerCommand('aiAgent.openPanel', () => {
        aiAgentWebviewProvider.createOrShowWebview();
    });

    const sendMessageCommand = vscode.commands.registerCommand('aiAgent.sendMessage', async () => {
        const message = await vscode.window.showInputBox({
            placeHolder: 'Enter your message for the AI agent...',
            prompt: 'Send a message to the AI agent'
        });

        if (message) {
            try {
                const response = await aiAgentService.sendMessage(message);
                vscode.window.showInformationMessage(`AI Agent Response: ${response}`);
                
                // Also send to webview if it's open
                if (aiAgentWebviewProvider.isWebviewVisible()) {
                    aiAgentWebviewProvider.postMessageToWebview({
                        type: 'aiResponse',
                        data: { message: response }
                    });
                }
            } catch (error) {
                vscode.window.showErrorMessage(`Error communicating with AI agent: ${error}`);
            }
        }
    });

    context.subscriptions.push(openPanelCommand);
    context.subscriptions.push(sendMessageCommand);

    // Show welcome message
    vscode.window.showInformationMessage('AI Agent Extension activated successfully!');
}

export function deactivate() {
    console.log('AI Agent Extension is being deactivated');
    
    if (aiAgentService) {
        aiAgentService.dispose();
    }
}