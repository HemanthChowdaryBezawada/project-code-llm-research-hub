import * as vscode from 'vscode';
import { CodeCompletionService } from '../services/codeCompletionService';

export class AICompletionProvider implements vscode.CompletionItemProvider {
    private completionService: CodeCompletionService;
    private disposables: vscode.Disposable[] = [];

    constructor() {
        this.completionService = new CodeCompletionService();
        
        // Listen for configuration changes
        this.disposables.push(
            vscode.workspace.onDidChangeConfiguration((event) => {
                if (event.affectsConfiguration('aiAgent.completion')) {
                    this.completionService.updateSettings();
                }
            })
        );
    }

    /**
     * Provide completion items for the given position and document.
     * @param document The document in which the command was invoked.
     * @param position The position at which the command was invoked.
     * @param token A cancellation token.
     * @param context How the completion was triggered.
     * @returns An array of completions, a completion list, or a thenable that yields either.
     */
    public async provideCompletionItems(
        document: vscode.TextDocument,
        position: vscode.Position,
        token: vscode.CancellationToken,
        context: vscode.CompletionContext
    ): Promise<vscode.CompletionItem[] | vscode.CompletionList | null> {
        
        try {
            // Check if completion is enabled
            const config = vscode.workspace.getConfiguration('aiAgent');
            const enabled = config.get<boolean>('completion.enabled', true);
            
            if (!enabled) {
                return null;
            }

            // Don't provide completions for certain trigger kinds unless specifically configured
            if (context.triggerKind === vscode.CompletionTriggerKind.TriggerForIncompleteCompletions) {
                // For incomplete completions, only proceed if we have a reasonable trigger character
                const triggerCharacter = context.triggerCharacter;
                if (!triggerCharacter || !this.isValidTriggerCharacter(triggerCharacter)) {
                    return null;
                }
            }

            // Get completions from AI service
            const completions = await this.completionService.getCompletions(document, position, token);
            
            if (completions.length === 0) {
                return null;
            }

            // Create completion list with proper configuration
            const completionList = new vscode.CompletionList(completions, false);
            
            return completionList;

        } catch (error) {
            console.error('Error in AI completion provider:', error);
            return null;
        }
    }

    /**
     * Resolve a completion item if possible.
     * @param item A completion item that was previously returned.
     * @param token A cancellation token.
     * @returns The resolved completion item or a thenable that yields such.
     */
    public resolveCompletionItem?(
        item: vscode.CompletionItem,
        token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.CompletionItem> {
        
        // For AI completions, we can add additional documentation or details here
        // For now, we'll just return the item as-is since we set the documentation in the provider
        return item;
    }

    /**
     * Check if a trigger character is valid for our AI completions
     * @param triggerCharacter The character that triggered completion
     * @returns True if it's a valid trigger character
     */
    private isValidTriggerCharacter(triggerCharacter: string): boolean {
        const config = vscode.workspace.getConfiguration('aiAgent');
        const triggerChars = config.get<string[]>('completion.triggerCharacters', ['.', '(', '[', '{', ' ']);
        return triggerChars.includes(triggerCharacter);
    }

    /**
     * Dispose of resources
     */
    public dispose(): void {
        this.disposables.forEach(d => d.dispose());
        this.completionService.dispose();
    }
}

/**
 * Register the AI completion provider for supported languages
 * @param context Extension context
 * @returns Array of disposables
 */
export function registerAICompletionProvider(context: vscode.ExtensionContext): vscode.Disposable[] {
    const provider = new AICompletionProvider();
    const disposables: vscode.Disposable[] = [];

    // Get supported languages from configuration
    const config = vscode.workspace.getConfiguration('aiAgent');
    const supportedLanguages = config.get<string[]>('completion.supportedLanguages', [
        'python',
        'javascript',
        'typescript',
        'java',
        'csharp',
        'cpp',
        'c',
        'go',
        'rust',
        'php',
        'ruby',
        'swift',
        'kotlin',
        'scala',
        'dart',
        'html',
        'css',
        'json',
        'yaml',
        'markdown'
    ]);

    // Get trigger characters from configuration
    const triggerCharacters = config.get<string[]>('completion.triggerCharacters', ['.', '(', '[', '{', ' ']);

    // Register completion provider for each supported language
    for (const language of supportedLanguages) {
        const registration = vscode.languages.registerCompletionItemProvider(
            { language: language, scheme: 'file' },
            provider,
            ...triggerCharacters
        );
        
        disposables.push(registration);
        context.subscriptions.push(registration);
    }

    // Add the provider itself to disposables
    disposables.push(provider);
    context.subscriptions.push(provider);

    return disposables;
}