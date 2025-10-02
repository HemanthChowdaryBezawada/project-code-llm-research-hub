// @ts-check

(function () {
    const vscode = acquireVsCodeApi();

    // DOM Elements
    const messageInput = document.getElementById('messageInput');
    const sendButton = document.getElementById('sendMessage');
    const chatMessages = document.getElementById('chatMessages');
    const connectionStatus = document.getElementById('connectionStatus');
    const statusText = document.getElementById('statusText');
    const backendUrlInput = document.getElementById('backendUrl');
    const apiKeyInput = document.getElementById('apiKey');
    const updateConfigButton = document.getElementById('updateConfig');
    const testConnectionButton = document.getElementById('testConnection');

    let isLoading = false;

    // Initialize the interface
    function initialize() {
        setupEventListeners();
        testInitialConnection();
        loadSavedConfig();
    }

    function setupEventListeners() {
        // Send message on button click
        sendButton.addEventListener('click', sendMessage);

        // Send message on Enter (Ctrl+Enter for new line)
        messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
                e.preventDefault();
                sendMessage();
            }
        });

        // Auto-resize textarea
        messageInput.addEventListener('input', autoResizeTextarea);

        // Configuration buttons
        updateConfigButton.addEventListener('click', updateConfiguration);
        testConnectionButton.addEventListener('click', testConnection);

        // Enable/disable send button based on input
        messageInput.addEventListener('input', updateSendButtonState);
    }

    function autoResizeTextarea() {
        messageInput.style.height = 'auto';
        const scrollHeight = messageInput.scrollHeight;
        const maxHeight = 120; // max-height from CSS
        const minHeight = 60;  // min-height from CSS
        
        messageInput.style.height = Math.min(Math.max(scrollHeight, minHeight), maxHeight) + 'px';
        updateSendButtonState();
    }

    function updateSendButtonState() {
        const hasText = messageInput.value.trim().length > 0;
        sendButton.disabled = !hasText || isLoading;
    }

    function sendMessage() {
        const message = messageInput.value.trim();
        if (!message || isLoading) return;

        // Add user message to chat
        addMessageToChat('user', message);

        // Clear input
        messageInput.value = '';
        autoResizeTextarea();

        // Send to backend
        vscode.postMessage({
            type: 'sendMessage',
            data: { message }
        });
    }

    function addMessageToChat(sender, content, timestamp = Date.now()) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.textContent = content;

        const timeDiv = document.createElement('div');
        timeDiv.className = 'message-time';
        timeDiv.textContent = new Date(timestamp).toLocaleTimeString();

        messageDiv.appendChild(contentDiv);
        messageDiv.appendChild(timeDiv);

        chatMessages.appendChild(messageDiv);
        scrollToBottom();
    }

    function addLoadingMessage() {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message ai-message loading';
        messageDiv.id = 'loading-message';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.textContent = 'AI is thinking';

        messageDiv.appendChild(contentDiv);
        chatMessages.appendChild(messageDiv);
        scrollToBottom();
    }

    function removeLoadingMessage() {
        const loadingMessage = document.getElementById('loading-message');
        if (loadingMessage) {
            loadingMessage.remove();
        }
    }

    function scrollToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function updateConnectionStatus(connected, statusMessage = '') {
        const statusIndicator = connectionStatus;
        const statusTextElement = statusText;

        statusIndicator.className = 'status-indicator';
        
        if (connected === true) {
            statusIndicator.classList.add('connected');
            statusTextElement.textContent = 'Connected';
        } else if (connected === false) {
            statusIndicator.classList.add('disconnected');
            statusTextElement.textContent = statusMessage || 'Disconnected';
        } else {
            statusIndicator.classList.add('connecting');
            statusTextElement.textContent = statusMessage || 'Connecting...';
        }
    }

    function testInitialConnection() {
        updateConnectionStatus(null, 'Testing connection...');
        vscode.postMessage({ type: 'testConnection', data: {} });
    }

    function testConnection() {
        testConnectionButton.disabled = true;
        testConnectionButton.textContent = 'Testing...';
        
        updateConnectionStatus(null, 'Testing connection...');
        vscode.postMessage({ type: 'testConnection', data: {} });

        setTimeout(() => {
            testConnectionButton.disabled = false;
            testConnectionButton.textContent = 'Test Connection';
        }, 3000);
    }

    function updateConfiguration() {
        const backendUrl = backendUrlInput.value.trim();
        const apiKey = apiKeyInput.value.trim();

        const config = {};
        if (backendUrl) config.backendUrl = backendUrl;
        if (apiKey) config.apiKey = apiKey;

        if (Object.keys(config).length === 0) {
            addMessageToChat('system', 'No configuration changes to apply.');
            return;
        }

        vscode.postMessage({
            type: 'updateConfig',
            data: config
        });

        // Save config to local storage
        saveConfigToLocalStorage(config);
    }

    function saveConfigToLocalStorage(config) {
        try {
            const existingConfig = JSON.parse(localStorage.getItem('aiAgentConfig') || '{}');
            const newConfig = { ...existingConfig, ...config };
            localStorage.setItem('aiAgentConfig', JSON.stringify(newConfig));
        } catch (error) {
            console.error('Failed to save config:', error);
        }
    }

    function loadSavedConfig() {
        try {
            const savedConfig = JSON.parse(localStorage.getItem('aiAgentConfig') || '{}');
            if (savedConfig.backendUrl) {
                backendUrlInput.value = savedConfig.backendUrl;
            }
            if (savedConfig.apiKey) {
                apiKeyInput.value = savedConfig.apiKey;
            }
        } catch (error) {
            console.error('Failed to load saved config:', error);
        }
    }

    function setLoadingState(loading) {
        isLoading = loading;
        
        if (loading) {
            addLoadingMessage();
            sendButton.querySelector('.btn-text').style.display = 'none';
            sendButton.querySelector('.loading-spinner').style.display = 'inline';
        } else {
            removeLoadingMessage();
            sendButton.querySelector('.btn-text').style.display = 'inline';
            sendButton.querySelector('.loading-spinner').style.display = 'none';
        }
        
        updateSendButtonState();
    }

    // Handle messages from the extension
    window.addEventListener('message', event => {
        const message = event.data;
        console.log('Webview received message:', JSON.stringify(message));
        console.log('Message type:', message.type);

        switch (message.type) {
            case 'messageResponse':
                console.log('Processing messageResponse:', JSON.stringify(message.data));
                addMessageToChat('ai', message.data.aiResponse, message.data.timestamp);
                break;

            case 'error':
                console.log('Processing error:', JSON.stringify(message.data));
                addMessageToChat('error', message.data.message, message.data.timestamp);
                break;

            case 'loading':
                console.log('Processing loading state:', message.data.isLoading);
                setLoadingState(message.data.isLoading);
                break;

            case 'connectionStatus':
                const isConnected = message.data.isConnected;
                const errorMsg = message.data.error;
                updateConnectionStatus(isConnected, errorMsg);
                
                if (isConnected) {
                    addMessageToChat('system', 'Successfully connected to AI backend!');
                } else if (errorMsg) {
                    addMessageToChat('system', `Connection failed: ${errorMsg}`);
                }
                break;

            case 'configUpdated':
                if (message.data.success) {
                    addMessageToChat('system', 'Configuration updated successfully!');
                    // Test connection after config update
                    setTimeout(testInitialConnection, 1000);
                }
                break;

            case 'modelsResponse':
                const models = message.data.models;
                if (models && models.length > 0) {
                    addMessageToChat('system', `Available models: ${models.join(', ')}`);
                } else {
                    addMessageToChat('system', 'No models available from the backend.');
                }
                break;

            case 'aiResponse':
                // Handle direct AI responses (e.g., from command palette)
                addMessageToChat('ai', message.data.message);
                break;

            default:
                console.warn('Unknown message type:', message.type);
        }
    });

    // Focus on message input when webview becomes visible
    document.addEventListener('DOMContentLoaded', () => {
        messageInput.focus();
    });

    // Handle page visibility changes
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            messageInput.focus();
        }
    });

    // Initialize the application
    initialize();

    // Restore scroll position on reload
    const savedScrollPosition = sessionStorage.getItem('chatScrollPosition');
    if (savedScrollPosition) {
        chatMessages.scrollTop = parseInt(savedScrollPosition, 10);
    }

    // Save scroll position
    window.addEventListener('beforeunload', () => {
        sessionStorage.setItem('chatScrollPosition', chatMessages.scrollTop.toString());
    });

})();