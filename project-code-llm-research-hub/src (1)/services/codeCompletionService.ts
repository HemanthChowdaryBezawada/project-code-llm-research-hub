import * as vscode from 'vscode';
import axios, { AxiosResponse } from 'axios';
import { CodeContextService, CodeContext } from './codeContextService';
import { ErrorHandlingService } from './errorHandlingService';

export interface CompletionRequest {
    code: string;
    position: number;
    language: string;
    context?: string;
}

export interface CompletionResponse {
    completions: string[];
    status: string;
    timestamp: number;
    model: string;
}

export interface CompletionSettings {
    enabled: boolean;
    maxSuggestions: number;
    temperature: number;
    timeout: number;
    triggerCharacters: string[];
    backendUrl: string;
    useContext: boolean;
}

export class CodeCompletionService {
    private contextService: CodeContextService;
    private errorHandler: ErrorHandlingService;
    private settings: CompletionSettings = {} as CompletionSettings;
    private isRequestInProgress: boolean = false;
    private lastRequestTime: number = 0;
    private debounceDelay: number = 300; // ms

    constructor() {
        this.contextService = new CodeContextService();
        this.errorHandler = new ErrorHandlingService();
        this.loadSettings();
    }

    /**
     * Load completion settings from VS Code configuration
     */
    private loadSettings(): void {
        const config = vscode.workspace.getConfiguration('aiAgent');
        
        this.settings = {
            enabled: config.get<boolean>('completion.enabled', true),
            maxSuggestions: config.get<number>('completion.maxSuggestions', 3),
            temperature: config.get<number>('completion.temperature', 0.2),
            timeout: config.get<number>('completion.timeout', 5000),
            triggerCharacters: config.get<string[]>('completion.triggerCharacters', ['.', '(', '[', '{', ' ']),
            backendUrl: config.get<string>('backendUrl', 'http://localhost:3000'),
            useContext: config.get<boolean>('completion.useContext', true)
        };
    }

    /**
     * Get code completions from AI service
     * @param document The text document
     * @param position The cursor position
     * @param token Cancellation token
     * @returns Promise with completion items
     */
    public async getCompletions(
        document: vscode.TextDocument,
        position: vscode.Position,
        token: vscode.CancellationToken
    ): Promise<vscode.CompletionItem[]> {
        
        if (!this.settings.enabled || this.isRequestInProgress) {
            return [];
        }

        try {
            this.isRequestInProgress = true;

            // Debounce rapid requests
            const now = Date.now();
            if (now - this.lastRequestTime < this.debounceDelay) {
                return [];
            }
            this.lastRequestTime = now;

            // Check if we should trigger completion
            if (!this.shouldTriggerCompletion(document, position)) {
                return [];
            }

            // Extract context
            const context = this.settings.useContext ? 
                this.contextService.extractContext(document, position) : null;

            // Prepare completion request
            const beforeCursor = this.contextService.getTextBeforeCursor(document, position);
            const afterCursor = this.contextService.getTextAfterCursor(document, position);
            const fullCode = beforeCursor + afterCursor;

            const request: CompletionRequest = {
                code: fullCode,
                position: beforeCursor.length,
                language: document.languageId,
                context: context ? this.contextService.formatContextForAI(context) : undefined
            };

            // Make request to AI service
            const completions = await this.requestCompletions(request, token);

            // Convert to VS Code completion items
            return this.createCompletionItems(completions, document, position);

        } catch (error) {
            this.errorHandler.handleCompletionError(error, 'AI Completion Request');
            return [];
        } finally {
            this.isRequestInProgress = false;
        }
    }

    /**
     * Request completions from the AI backend
     * @param request Completion request
     * @param token Cancellation token
     * @returns Promise with completion strings
     */
    private async requestCompletions(
        request: CompletionRequest,
        token: vscode.CancellationToken
    ): Promise<string[]> {
        
        try {
            const response: AxiosResponse<CompletionResponse> = await axios.post(
                `${this.settings.backendUrl}/api/completion`,
                request,
                {
                    timeout: this.settings.timeout,
                    cancelToken: axios.CancelToken.source().token
                }
            );

            if (response.data && response.data.completions) {
                return response.data.completions.slice(0, this.settings.maxSuggestions);
            } else {
                console.warn('Invalid completion response format');
                return [];
            }

        } catch (error) {
            if (axios.isCancel(error)) {
                // Request was cancelled, this is expected behavior
                return [];
            } else {
                this.errorHandler.handleCompletionError(error, 'Backend Request');
                return [];
            }
        }
    }

    /**
     * Create VS Code completion items from AI completions
     * @param completions Raw completion strings from AI
     * @param document The text document
     * @param position The cursor position
     * @returns Array of completion items
     */
    private createCompletionItems(
        completions: string[],
        document: vscode.TextDocument,
        position: vscode.Position
    ): vscode.CompletionItem[] {
        
        const items: vscode.CompletionItem[] = [];
        
        for (let i = 0; i < completions.length; i++) {
            const completion = completions[i];
            
            if (!completion || completion.trim().length === 0) {
                continue;
            }

            // Clean up the completion text
            const cleanedCompletion = this.cleanCompletion(completion);
            
            if (cleanedCompletion.length === 0) {
                continue;
            }

            // Create completion item
            const item = new vscode.CompletionItem(
                cleanedCompletion,
                this.getCompletionKind(cleanedCompletion, document.languageId)
            );

            // Set additional properties
            item.detail = `AI Suggestion ${i + 1}`;
            item.documentation = new vscode.MarkdownString(
                `**Qwen AI Code Completion**\n\n\`\`\`${document.languageId}\n${cleanedCompletion}\n\`\`\``
            );
            
            // Set sort order (higher priority for first suggestions)
            item.sortText = `00${i}`;
            
            // Set insert text
            item.insertText = cleanedCompletion;
            
            // Add icon (if supported)
            // item.iconPath = new vscode.ThemeIcon('lightbulb');

            items.push(item);
        }

        return items;
    }

    /**
     * Clean up completion text from AI
     * @param completion Raw completion text
     * @returns Cleaned completion text
     */
    private cleanCompletion(completion: string): string {
        // Remove common artifacts and clean up
        let cleaned = completion;
        
        // Remove leading/trailing whitespace
        cleaned = cleaned.trim();
        
        // Remove special tokens that might have leaked through
        cleaned = cleaned.replace(/<\|fim_middle\|>|<\|fim_prefix\|>|<\|fim_suffix\|>/g, '');
        
        // Remove incomplete lines that end abruptly
        const lines = cleaned.split('\n');
        if (lines.length > 1) {
            const lastLine = lines[lines.length - 1];
            if (lastLine.trim().length === 0) {
                lines.pop();
                cleaned = lines.join('\n');
            }
        }

        return cleaned;
    }

    /**
     * Determine the appropriate completion kind based on content
     * @param completion Completion text
     * @param language Programming language
     * @returns VS Code completion item kind
     */
    private getCompletionKind(completion: string, language: string): vscode.CompletionItemKind {
        const lowerCompletion = completion.toLowerCase();
        
        // Function-like completions
        if (completion.includes('(') && completion.includes(')')) {
            if (lowerCompletion.includes('def ') || 
                lowerCompletion.includes('function ') ||
                lowerCompletion.includes('=>')) {
                return vscode.CompletionItemKind.Function;
            } else {
                return vscode.CompletionItemKind.Method;
            }
        }
        
        // Class definitions
        if (lowerCompletion.includes('class ')) {
            return vscode.CompletionItemKind.Class;
        }
        
        // Variable assignments
        if (completion.includes('=') && !completion.includes('==') && !completion.includes('!=')) {
            return vscode.CompletionItemKind.Variable;
        }
        
        // Import statements
        if (lowerCompletion.includes('import ') || lowerCompletion.includes('from ')) {
            return vscode.CompletionItemKind.Module;
        }
        
        // Default to text
        return vscode.CompletionItemKind.Text;
    }

    /**
     * Determine if completion should be triggered at current position
     * @param document Text document
     * @param position Cursor position
     * @returns True if completion should be triggered
     */
    private shouldTriggerCompletion(document: vscode.TextDocument, position: vscode.Position): boolean {
        const line = document.lineAt(position.line);
        const lineText = line.text;
        const charBefore = position.character > 0 ? lineText.charAt(position.character - 1) : '';
        
        // Don't trigger in comments (simple check)
        const textBeforeCursor = lineText.substring(0, position.character);
        if (this.isInComment(textBeforeCursor, document.languageId)) {
            return false;
        }
        
        // Don't trigger in strings (simple check)
        if (this.isInString(textBeforeCursor)) {
            return false;
        }
        
        // Check if we should trigger based on trigger characters
        if (this.settings.triggerCharacters.includes(charBefore)) {
            return true;
        }
        
        // Check if we have enough context for meaningful completion
        if (textBeforeCursor.trim().length >= 2) {
            return true;
        }
        
        return false;
    }

    /**
     * Simple check if cursor is in a comment
     * @param textBeforeCursor Text before cursor on current line
     * @param language Programming language
     * @returns True if likely in a comment
     */
    private isInComment(textBeforeCursor: string, language: string): boolean {
        switch (language) {
            case 'python':
                return textBeforeCursor.includes('#');
            case 'javascript':
            case 'typescript':
            case 'java':
            case 'csharp':
                return textBeforeCursor.includes('//');
            default:
                return false;
        }
    }

    /**
     * Simple check if cursor is in a string
     * @param textBeforeCursor Text before cursor on current line
     * @returns True if likely in a string
     */
    private isInString(textBeforeCursor: string): boolean {
        const singleQuotes = (textBeforeCursor.match(/'/g) || []).length;
        const doubleQuotes = (textBeforeCursor.match(/"/g) || []).length;
        
        // Simple heuristic: odd number of quotes suggests we're in a string
        return (singleQuotes % 2 === 1) || (doubleQuotes % 2 === 1);
    }

    /**
     * Update settings when configuration changes
     */
    public updateSettings(): void {
        this.loadSettings();
    }

    /**
     * Dispose of resources
     */
    public dispose(): void {
        this.errorHandler.dispose();
    }
}