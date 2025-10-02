import * as vscode from 'vscode';
import { AIAgentWebviewProvider } from './webview/webviewProvider';
import { AIAgentService } from './services/aiAgentService';
import { registerAICompletionProvider } from './providers/aiCompletionProvider';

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

    // Register AI completion provider
    registerAICompletionProvider(context);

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

    // Toggle completion command
    const toggleCompletionCommand = vscode.commands.registerCommand('aiAgent.toggleCompletion', () => {
        const config = vscode.workspace.getConfiguration('aiAgent');
        const currentEnabled = config.get<boolean>('completion.enabled', true);
        config.update('completion.enabled', !currentEnabled, vscode.ConfigurationTarget.Global);
        
        const status = !currentEnabled ? 'enabled' : 'disabled';
        vscode.window.showInformationMessage(`AI Code Completion ${status}`);
    });

    // Explain code command
    const explainCodeCommand = vscode.commands.registerCommand('aiAgent.explainCode', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showWarningMessage('No active editor found');
            return;
        }

        const selection = editor.selection;
        const selectedText = editor.document.getText(selection);
        
        if (!selectedText.trim()) {
            vscode.window.showWarningMessage('Please select some code to explain');
            return;
        }

        try {
            const context = `Please explain this ${editor.document.languageId} code:\n\n${selectedText}`;
            const response = await aiAgentService.sendMessage('Explain this code', context);
            
            // Show in webview if available, otherwise show as information message
            if (aiAgentWebviewProvider.isWebviewVisible()) {
                aiAgentWebviewProvider.postMessageToWebview({
                    type: 'codeExplanation',
                    data: { 
                        code: selectedText,
                        explanation: response,
                        language: editor.document.languageId
                    }
                });
                aiAgentWebviewProvider.createOrShowWebview();
            } else {
                // Create and show webview with the explanation
                aiAgentWebviewProvider.createOrShowWebview();
                setTimeout(() => {
                    aiAgentWebviewProvider.postMessageToWebview({
                        type: 'codeExplanation',
                        data: { 
                            code: selectedText,
                            explanation: response,
                            language: editor.document.languageId
                        }
                    });
                }, 1000);
            }
        } catch (error) {
            vscode.window.showErrorMessage(`Error explaining code: ${error}`);
        }
    });

    context.subscriptions.push(openPanelCommand);
    context.subscriptions.push(sendMessageCommand);
    context.subscriptions.push(toggleCompletionCommand);
    context.subscriptions.push(explainCodeCommand);

    // Show welcome message
    vscode.window.showInformationMessage('AI Agent Extension activated successfully!');
}

export function deactivate() {
    console.log('AI Agent Extension is being deactivated');
    
    if (aiAgentService) {
        aiAgentService.dispose();
    }
}