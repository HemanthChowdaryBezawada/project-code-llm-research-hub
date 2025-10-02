"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deactivate = exports.activate = void 0;
const vscode = require("vscode");
const webviewProvider_1 = require("./webview/webviewProvider");
const aiAgentService_1 = require("./services/aiAgentService");
let aiAgentWebviewProvider;
let aiAgentService;
function activate(context) {
    console.log('AI Agent Extension is being activated');
    // Initialize services
    aiAgentService = new aiAgentService_1.AIAgentService();
    aiAgentWebviewProvider = new webviewProvider_1.AIAgentWebviewProvider(context, aiAgentService);
    // Register webview provider
    context.subscriptions.push(vscode.window.registerWebviewViewProvider('aiAgentView', aiAgentWebviewProvider));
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
            }
            catch (error) {
                vscode.window.showErrorMessage(`Error communicating with AI agent: ${error}`);
            }
        }
    });
    context.subscriptions.push(openPanelCommand);
    context.subscriptions.push(sendMessageCommand);
    // Show welcome message
    vscode.window.showInformationMessage('AI Agent Extension activated successfully!');
}
exports.activate = activate;
function deactivate() {
    console.log('AI Agent Extension is being deactivated');
    if (aiAgentService) {
        aiAgentService.dispose();
    }
}
exports.deactivate = deactivate;
//# sourceMappingURL=extension.js.map