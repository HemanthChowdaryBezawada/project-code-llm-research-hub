const express = require('express');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3000;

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
app.post('/api/chat', (req, res) => {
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

        // Simulate processing delay
        setTimeout(() => {
            // Get or create conversation for user
            if (!conversations.has(userId)) {
                conversations.set(userId, []);
            }
            
            const userConversation = conversations.get(userId);
            userConversation.push({ role: 'user', message, timestamp: Date.now() });

            // Generate mock response (replace with actual AI logic)
            let aiResponse;
            
            if (message.toLowerCase().includes('hello') || message.toLowerCase().includes('hi')) {
                aiResponse = "Hello! I'm your AI coding assistant. How can I help you today?";
            } else if (message.toLowerCase().includes('error') || message.toLowerCase().includes('bug')) {
                aiResponse = "I can help you debug that issue. Can you share the specific error message and relevant code?";
            } else if (message.toLowerCase().includes('code') || message.toLowerCase().includes('function')) {
                aiResponse = "I'd be happy to help with your code! Please share the code you're working with and I'll provide suggestions.";
            } else if (message.toLowerCase().includes('test')) {
                aiResponse = "Great! I can help you with testing strategies, writing unit tests, or debugging test failures.";
            } else {
                // Random response for other messages
                aiResponse = mockResponses[Math.floor(Math.random() * mockResponses.length)];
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
                conversationLength: userConversation.length
            });

            console.log(`Sent response to ${userId || 'unknown'}: ${aiResponse}`);
        }, Math.random() * 1000 + 500); // Random delay between 500-1500ms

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