import * as vscode from 'vscode';

export enum ErrorType {
    NETWORK_ERROR = 'network_error',
    TIMEOUT_ERROR = 'timeout_error',
    MODEL_ERROR = 'model_error',
    CONFIGURATION_ERROR = 'config_error',
    VALIDATION_ERROR = 'validation_error',
    UNKNOWN_ERROR = 'unknown_error'
}

export interface ErrorInfo {
    type: ErrorType;
    message: string;
    details?: string;
    timestamp: number;
    context?: string;
}

export class ErrorHandlingService {
    private errorLog: ErrorInfo[] = [];
    private maxLogSize = 100;
    private outputChannel: vscode.OutputChannel;

    constructor() {
        this.outputChannel = vscode.window.createOutputChannel('AI Agent');
    }

    /**
     * Handle and log an error
     * @param error The error object or message
     * @param context Additional context about where the error occurred
     * @param showToUser Whether to show the error to the user
     */
    public handleError(error: any, context?: string, showToUser = false): ErrorInfo {
        const errorInfo = this.classifyError(error, context);
        
        // Log the error
        this.logError(errorInfo);
        
        // Show to user if requested
        if (showToUser) {
            this.showErrorToUser(errorInfo);
        }
        
        return errorInfo;
    }

    /**
     * Handle completion-specific errors
     * @param error The error from completion request
     * @param context Additional context
     * @returns Classified error info
     */
    public handleCompletionError(error: any, context?: string): ErrorInfo {
        const errorInfo = this.classifyError(error, context || 'Code Completion');
        
        // Log the error
        this.logError(errorInfo);
        
        // For completion errors, we usually don't show pop-ups to avoid interrupting workflow
        // Instead, log to output channel
        this.outputChannel.appendLine(`[${new Date().toISOString()}] Completion Error: ${errorInfo.message}`);
        if (errorInfo.details) {
            this.outputChannel.appendLine(`Details: ${errorInfo.details}`);
        }
        
        return errorInfo;
    }

    /**
     * Handle chat-related errors
     * @param error The error from chat request
     * @param context Additional context
     * @param showToUser Whether to show notification to user
     * @returns Classified error info
     */
    public handleChatError(error: any, context?: string, showToUser = true): ErrorInfo {
        const errorInfo = this.classifyError(error, context || 'Chat');
        
        // Log the error
        this.logError(errorInfo);
        
        // Show to user for chat errors as they expect feedback
        if (showToUser) {
            this.showErrorToUser(errorInfo);
        }
        
        return errorInfo;
    }

    /**
     * Classify the error based on its characteristics
     * @param error The error object or message
     * @param context Additional context
     * @returns Classified error info
     */
    private classifyError(error: any, context?: string): ErrorInfo {
        const timestamp = Date.now();
        let type: ErrorType;
        let message: string;
        let details: string | undefined;

        if (typeof error === 'string') {
            message = error;
            type = ErrorType.UNKNOWN_ERROR;
        } else if (error?.code) {
            // Axios or network errors
            switch (error.code) {
                case 'ECONNREFUSED':
                case 'ECONNRESET':
                case 'ENOTFOUND':
                    type = ErrorType.NETWORK_ERROR;
                    message = 'Cannot connect to AI backend server';
                    details = `Network error: ${error.code} - ${error.message}`;
                    break;
                case 'ECONNABORTED':
                    type = ErrorType.TIMEOUT_ERROR;
                    message = 'Request timed out';
                    details = 'The AI service took too long to respond';
                    break;
                default:
                    type = ErrorType.NETWORK_ERROR;
                    message = 'Network error occurred';
                    details = error.message || error.code;
            }
        } else if (error?.response) {
            // HTTP response errors
            const status = error.response.status;
            
            if (status >= 400 && status < 500) {
                type = ErrorType.CONFIGURATION_ERROR;
                if (status === 401 || status === 403) {
                    message = 'Authentication failed';
                    details = 'Check your API key or backend configuration';
                } else if (status === 400) {
                    message = 'Invalid request';
                    details = error.response.data?.message || 'Bad request sent to server';
                } else {
                    message = `Client error (${status})`;
                    details = error.response.data?.message || error.message;
                }
            } else if (status >= 500) {
                type = ErrorType.MODEL_ERROR;
                message = 'Server error occurred';
                details = `Server returned ${status}: ${error.response.data?.message || error.message}`;
            } else {
                type = ErrorType.UNKNOWN_ERROR;
                message = `HTTP error ${status}`;
                details = error.response.data?.message || error.message;
            }
        } else if (error?.name === 'TimeoutError' || error?.message?.includes('timeout')) {
            type = ErrorType.TIMEOUT_ERROR;
            message = 'Request timed out';
            details = 'The AI service took too long to respond. Try increasing the timeout setting.';
        } else if (error?.message?.includes('model') || error?.message?.includes('tokenizer')) {
            type = ErrorType.MODEL_ERROR;
            message = 'AI model error';
            details = error.message;
        } else {
            type = ErrorType.UNKNOWN_ERROR;
            message = error?.message || 'An unexpected error occurred';
            details = error?.stack || JSON.stringify(error);
        }

        return {
            type,
            message,
            details,
            timestamp,
            context
        };
    }

    /**
     * Log error to internal log and output channel
     * @param errorInfo Error information to log
     */
    private logError(errorInfo: ErrorInfo): void {
        // Add to internal log
        this.errorLog.push(errorInfo);
        
        // Keep log size manageable
        if (this.errorLog.length > this.maxLogSize) {
            this.errorLog.shift();
        }
        
        // Log to VS Code output channel
        const timestamp = new Date(errorInfo.timestamp).toISOString();
        this.outputChannel.appendLine(`[${timestamp}] ${errorInfo.type.toUpperCase()}: ${errorInfo.message}`);
        
        if (errorInfo.context) {
            this.outputChannel.appendLine(`  Context: ${errorInfo.context}`);
        }
        
        if (errorInfo.details) {
            this.outputChannel.appendLine(`  Details: ${errorInfo.details}`);
        }
    }

    /**
     * Show error to user via appropriate notification
     * @param errorInfo Error information to show
     */
    private showErrorToUser(errorInfo: ErrorInfo): void {
        const userMessage = this.getUserFriendlyMessage(errorInfo);
        
        switch (errorInfo.type) {
            case ErrorType.NETWORK_ERROR:
            case ErrorType.TIMEOUT_ERROR:
                vscode.window.showWarningMessage(userMessage, 'Open Settings', 'View Logs').then(selection => {
                    if (selection === 'Open Settings') {
                        vscode.commands.executeCommand('workbench.action.openSettings', 'aiAgent');
                    } else if (selection === 'View Logs') {
                        this.outputChannel.show();
                    }
                });
                break;
            case ErrorType.CONFIGURATION_ERROR:
                vscode.window.showErrorMessage(userMessage, 'Open Settings').then(selection => {
                    if (selection === 'Open Settings') {
                        vscode.commands.executeCommand('workbench.action.openSettings', 'aiAgent');
                    }
                });
                break;
            case ErrorType.MODEL_ERROR:
                vscode.window.showErrorMessage(userMessage, 'View Logs').then(selection => {
                    if (selection === 'View Logs') {
                        this.outputChannel.show();
                    }
                });
                break;
            default:
                vscode.window.showInformationMessage(userMessage);
        }
    }

    /**
     * Get user-friendly error message
     * @param errorInfo Error information
     * @returns User-friendly message
     */
    private getUserFriendlyMessage(errorInfo: ErrorInfo): string {
        switch (errorInfo.type) {
            case ErrorType.NETWORK_ERROR:
                return 'Cannot connect to AI backend. Please check if the server is running and the URL is correct.';
            case ErrorType.TIMEOUT_ERROR:
                return 'AI request timed out. The server might be busy or your timeout setting is too low.';
            case ErrorType.CONFIGURATION_ERROR:
                return 'Configuration error. Please check your backend URL and API key settings.';
            case ErrorType.MODEL_ERROR:
                return 'AI model error. The model might be loading or encountering issues.';
            case ErrorType.VALIDATION_ERROR:
                return 'Invalid input provided to AI service.';
            default:
                return 'An unexpected error occurred. Please check the logs for more details.';
        }
    }

    /**
     * Get recent errors for diagnostics
     * @param count Number of recent errors to return
     * @returns Array of recent error info
     */
    public getRecentErrors(count = 10): ErrorInfo[] {
        return this.errorLog.slice(-count);
    }

    /**
     * Clear error log
     */
    public clearErrorLog(): void {
        this.errorLog = [];
    }

    /**
     * Get error statistics
     * @returns Object with error type counts
     */
    public getErrorStatistics(): { [key: string]: number } {
        const stats: { [key: string]: number } = {};
        
        for (const error of this.errorLog) {
            stats[error.type] = (stats[error.type] || 0) + 1;
        }
        
        return stats;
    }

    /**
     * Check if backend is potentially down based on recent errors
     * @returns True if backend appears to be down
     */
    public isBackendDown(): boolean {
        const recentErrors = this.getRecentErrors(5);
        const networkErrors = recentErrors.filter(e => 
            e.type === ErrorType.NETWORK_ERROR || e.type === ErrorType.TIMEOUT_ERROR
        );
        
        // If 3 or more of the last 5 errors are network-related, backend might be down
        return networkErrors.length >= 3;
    }

    /**
     * Dispose of resources
     */
    public dispose(): void {
        this.outputChannel.dispose();
    }
}