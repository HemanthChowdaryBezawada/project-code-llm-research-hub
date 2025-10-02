import axios, { AxiosResponse } from 'axios';
import * as vscode from 'vscode';

interface AIResponse {
    message: string;
    status: string;
    timestamp: number;
}

interface AIRequest {
    message: string;
    context?: string;
    userId?: string;
}

export class AIAgentService {
    private readonly baseUrl: string;
    private readonly timeout: number;
    private readonly apiKey: string | undefined;

    constructor() {
        // Get configuration from VS Code settings
        const config = vscode.workspace.getConfiguration('aiAgent');
        this.baseUrl = config.get<string>('backendUrl') || 'http://localhost:3000';
        this.timeout = config.get<number>('timeout') || 10000;
        this.apiKey = config.get<string>('apiKey');
        
        console.log(`AI Agent Service initialized with baseUrl: ${this.baseUrl}`);
    }

    /**
     * Send a message to the AI agent backend
     * @param message The message to send
     * @param context Optional context information
     * @returns Promise with AI response
     */
    async sendMessage(message: string, context?: string): Promise<string> {
        try {
            const request: AIRequest = {
                message,
                context,
                userId: await this.getUserId()
            };

            const headers: Record<string, string> = {
                'Content-Type': 'application/json'
            };

            if (this.apiKey) {
                headers['Authorization'] = `Bearer ${this.apiKey}`;
            }

            const response: AxiosResponse<AIResponse> = await axios.post(
                `${this.baseUrl}/api/chat`,
                request,
                {
                    headers,
                    timeout: this.timeout
                }
            );

            if (response.data && response.data.message) {
                return response.data.message;
            } else {
                throw new Error('Invalid response format from AI agent');
            }
        } catch (error) {
            console.error('Error communicating with AI agent:', error);
            
            if (axios.isAxiosError(error)) {
                if (error.code === 'ECONNREFUSED') {
                    throw new Error('Cannot connect to AI agent backend. Make sure the backend server is running.');
                } else if (error.response) {
                    throw new Error(`AI agent returned error: ${error.response.status} - ${error.response.statusText}`);
                } else if (error.request) {
                    throw new Error('No response from AI agent backend. Check your network connection.');
                }
            }
            
            throw new Error(`Unexpected error: ${error}`);
        }
    }

    /**
     * Test connection to the backend
     * @returns Promise<boolean> indicating if connection is successful
     */
    async testConnection(): Promise<boolean> {
        try {
            const response = await axios.get(`${this.baseUrl}/api/health`, {
                timeout: 5000
            });
            return response.status === 200;
        } catch (error) {
            console.error('Health check failed:', error);
            return false;
        }
    }

    /**
     * Get available AI models from backend
     * @returns Promise with array of model names
     */
    async getAvailableModels(): Promise<string[]> {
        try {
            const response = await axios.get(`${this.baseUrl}/api/models`, {
                timeout: this.timeout
            });
            return response.data.models || [];
        } catch (error) {
            console.error('Error fetching models:', error);
            return [];
        }
    }

    /**
     * Update configuration settings
     * @param newConfig Partial configuration to update
     */
    updateConfig(newConfig: { backendUrl?: string; timeout?: number; apiKey?: string }) {
        const config = vscode.workspace.getConfiguration('aiAgent');
        
        if (newConfig.backendUrl) {
            config.update('backendUrl', newConfig.backendUrl, vscode.ConfigurationTarget.Global);
        }
        if (newConfig.timeout) {
            config.update('timeout', newConfig.timeout, vscode.ConfigurationTarget.Global);
        }
        if (newConfig.apiKey) {
            config.update('apiKey', newConfig.apiKey, vscode.ConfigurationTarget.Global);
        }
    }

    /**
     * Get a unique user identifier
     * @returns Promise<string> user ID
     */
    private async getUserId(): Promise<string> {
        // For now, return a simple identifier
        // In a real implementation, you might want to use machine ID or user settings
        return 'vscode-user-' + Math.random().toString(36).substr(2, 9);
    }

    /**
     * Dispose of resources
     */
    dispose(): void {
        // Clean up any resources if needed
        console.log('AI Agent Service disposed');
    }
}