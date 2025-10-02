const express = require('express');
const cors = require('cors');
const axios = require('axios');
const app = express();
const PORT = process.env.PORT || 3000;
const QWEN_BACKEND_URL = process.env.QWEN_BACKEND_URL || 'http://localhost:3001';

// Middleware
app.use(cors());
app.use(express.json());

// Simple in-memory conversation storage (replace with database in production)
const conversations = new Map();

// Mock AI responses (replace with actual AI integration)
const mockResponses = [
    "I'm here to help you with your coding tasks!",
    "That's an interesting question. Let me think about it...",
    "I can assist you with code analysis, debugging, and suggestions.",
    "Based on your request, here's what I would recommend...",
    "Let me help you solve that problem step by step.",
    "I understand what you're looking for. Here's my suggestion...",
    "That's a great question! Here's how I would approach it...",
    "I can definitely help you with that. Let me break it down..."
];

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.status(200).json({ 
        status: 'ok', 
        message: 'AI Agent Backend Server is running',
        timestamp: new Date().toISOString()
    });
});

// Get available models endpoint
app.get('/api/models', (req, res) => {
    res.json({
        models: [
            'gpt-3.5-turbo',
            'gpt-4',
            'claude-3-sonnet',
            'local-model-v1'
        ]
    });
});

// Main chat endpoint
app.post('/api/chat', async (req, res) => {
    try {
        const { message, context, userId } = req.body;

        if (!message) {
            return res.status(400).json({
                error: 'Message is required',
                status: 'error',
                timestamp: Date.now()
            });
        }

        console.log(`Received message from ${userId || 'unknown'}: ${message}`);

        // Get or create conversation for user
        if (!conversations.has(userId)) {
            conversations.set(userId, []);
        }
        
        const userConversation = conversations.get(userId);
        userConversation.push({ role: 'user', message, timestamp: Date.now() });

        // Try to get response from Qwen backend first
        try {
            const qwenResponse = await axios.post(`${QWEN_BACKEND_URL}/chat`, {
                message,
                context,
                userId,
                temperature: 0.7,
                max_tokens: 500
            }, {
                timeout: 10000 // 10 second timeout
            });

            if (qwenResponse.data && qwenResponse.data.message) {
                const aiResponse = qwenResponse.data.message;
                
                userConversation.push({ role: 'assistant', message: aiResponse, timestamp: Date.now() });

                // Keep only last 10 messages per user
                if (userConversation.length > 10) {
                    userConversation.splice(0, userConversation.length - 10);
                }

                res.json({
                    message: aiResponse,
                    status: 'success',
                    timestamp: Date.now(),
                    conversationLength: userConversation.length,
                    model: qwenResponse.data.model || 'qwen'
                });

                console.log(`Sent Qwen response to ${userId || 'unknown'}: ${aiResponse.substring(0, 100)}...`);
                return;
            }
        } catch (error) {
            console.warn('Qwen backend unavailable, falling back to mock response:', error.message);
        }

        // Fallback to mock response if Qwen is unavailable
        let aiResponse;
        
        if (message.toLowerCase().includes('hello') || message.toLowerCase().includes('hi')) {
            aiResponse = "Hello! I'm your AI coding assistant. How can I help you today? (Note: Qwen backend is currently unavailable, using fallback responses)";
        } else if (message.toLowerCase().includes('error') || message.toLowerCase().includes('bug')) {
            aiResponse = "I can help you debug that issue. Can you share the specific error message and relevant code? (Note: Qwen backend is currently unavailable)";
        } else if (message.toLowerCase().includes('code') || message.toLowerCase().includes('function')) {
            aiResponse = "I'd be happy to help with your code! Please share the code you're working with and I'll provide suggestions. (Note: Qwen backend is currently unavailable)";
        } else if (message.toLowerCase().includes('test')) {
            aiResponse = "Great! I can help you with testing strategies, writing unit tests, or debugging test failures. (Note: Qwen backend is currently unavailable)";
        } else {
            // Random response for other messages
            aiResponse = mockResponses[Math.floor(Math.random() * mockResponses.length)] + " (Note: Qwen backend is currently unavailable, using fallback responses)";
        }

        // Add context-aware responses
        if (context) {
            aiResponse += ` (Based on context: ${context.substring(0, 50)}...)`;
        }

        userConversation.push({ role: 'assistant', message: aiResponse, timestamp: Date.now() });

        // Keep only last 10 messages per user
        if (userConversation.length > 10) {
            userConversation.splice(0, userConversation.length - 10);
        }

        res.json({
            message: aiResponse,
            status: 'success',
            timestamp: Date.now(),
            conversationLength: userConversation.length,
            model: 'fallback'
        });

        console.log(`Sent fallback response to ${userId || 'unknown'}: ${aiResponse.substring(0, 100)}...`);
        
        // Add a small delay to simulate processing
        await new Promise(resolve => setTimeout(resolve, 500));

    } catch (error) {
        console.error('Error processing chat request:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: 'An error occurred while processing your request',
            status: 'error',
            timestamp: Date.now()
        });
    }
});

// Code completion endpoint
app.post('/api/completion', async (req, res) => {
    try {
        const { code, position, language, context } = req.body;

        if (code === undefined || position === undefined || !language) {
            return res.status(400).json({
                error: 'Code, position, and language are required',
                status: 'error',
                timestamp: Date.now()
            });
        }

        console.log(`Received completion request for ${language} at position ${position}`);

        // Try to get completions from Qwen backend first
        try {
            const qwenResponse = await axios.post(`${QWEN_BACKEND_URL}/completion`, {
                code,
                position,
                language,
                context,
                temperature: 0.2,
                max_tokens: 100,
                num_suggestions: 3
            }, {
                timeout: 5000 // 5 second timeout for completions
            });

            if (qwenResponse.data && qwenResponse.data.completions) {
                const completions = qwenResponse.data.completions;
                
                res.json({
                    completions,
                    status: 'success',
                    timestamp: Date.now(),
                    model: qwenResponse.data.model || 'qwen'
                });

                console.log(`Sent ${completions.length} Qwen completions for ${language}`);
                return;
            }
        } catch (error) {
            console.warn('Qwen backend unavailable for completion, falling back to mock:', error.message);
        }

        // Fallback to mock completions if Qwen is unavailable
        const mockCompletions = generateMockCompletions(code, position, language);
        
        res.json({
            completions: mockCompletions,
            status: 'success',
            timestamp: Date.now(),
            model: 'fallback'
        });

        console.log(`Sent ${mockCompletions.length} fallback completions for ${language}`);
        
    } catch (error) {
        console.error('Error processing completion request:', error);
        res.status(500).json({
            error: 'Internal server error',
            message: 'An error occurred while processing your completion request',
            status: 'error',
            timestamp: Date.now()
        });
    }
});

// Helper function to generate mock completions
function generateMockCompletions(code, position, language) {
    const beforeCursor = code.substring(0, position);
    const afterCursor = code.substring(position);
    const currentLine = beforeCursor.split('\n').pop() || '';
    
    const completions = [];
    
    // Language-specific mock completions
    switch (language) {
        case 'python':
            if (currentLine.trim().endsWith('.')) {
                completions.push('append()', 'join()', 'strip()', 'split()', 'replace()');
            } else if (currentLine.includes('def ')) {
                completions.push('\n    pass', '\n    return None', '\n    # TODO: implement');
            } else {
                completions.push('print()', 'len()', 'str()', 'int()', 'list()');
            }
            break;
            
        case 'javascript':
        case 'typescript':
            if (currentLine.trim().endsWith('.')) {
                completions.push('length', 'push()', 'pop()', 'map()', 'filter()');
            } else if (currentLine.includes('function ')) {
                completions.push(' {\n    \n}', '() {\n    \n}', ' => {\n    \n}');
            } else {
                completions.push('console.log()', 'const ', 'let ', 'function ', 'return ');
            }
            break;
            
        case 'java':
            if (currentLine.trim().endsWith('.')) {
                completions.push('length()', 'toString()', 'equals()', 'hashCode()');
            } else {
                completions.push('System.out.println()', 'public ', 'private ', 'static ', 'final ');
            }
            break;
            
        default:
            completions.push('// TODO: implement', '/* comment */', 'return;');
    }
    
    // Return only the first 3 completions and add note about fallback
    return completions.slice(0, 3).map(completion => 
        completion + ' /* AI backend unavailable - mock completion */'
    );
}

// Get conversation history
app.get('/api/conversation/:userId', (req, res) => {
    const { userId } = req.params;
    const conversation = conversations.get(userId) || [];
    
    res.json({
        conversation,
        length: conversation.length,
        status: 'success'
    });
});

// Clear conversation history
app.delete('/api/conversation/:userId', (req, res) => {
    const { userId } = req.params;
    conversations.delete(userId);
    
    res.json({
        message: 'Conversation cleared',
        status: 'success'
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({
        error: 'Internal server error',
        message: err.message,
        status: 'error',
        timestamp: Date.now()
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Not found',
        message: `Endpoint ${req.method} ${req.path} not found`,
        status: 'error',
        timestamp: Date.now()
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🤖 AI Agent Backend Server running on port ${PORT}`);
    console.log(`📋 Health check: http://localhost:${PORT}/api/health`);
    console.log(`💬 Chat endpoint: POST http://localhost:${PORT}/api/chat`);
    console.log(`🔧 Models endpoint: GET http://localhost:${PORT}/api/models`);
    console.log('========================================');
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down AI Agent Backend Server...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n🛑 Shutting down AI Agent Backend Server...');
    process.exit(0);
});