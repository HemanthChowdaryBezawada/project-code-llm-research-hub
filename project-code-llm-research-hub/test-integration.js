#!/usr/bin/env node

/**
 * Integration Test Script for AI Agent Extension
 * Tests all components: Node.js backend, Python backend, and API endpoints
 */

const axios = require('axios');
const { spawn } = require('child_process');

const NODE_BACKEND_URL = 'http://localhost:3000';
const PYTHON_BACKEND_URL = 'http://localhost:3001';

// Test configurations
const tests = [
    {
        name: 'Node.js Backend Health Check',
        url: `${NODE_BACKEND_URL}/api/health`,
        method: 'GET'
    },
    {
        name: 'Python Backend Health Check', 
        url: `${PYTHON_BACKEND_URL}/health`,
        method: 'GET'
    },
    {
        name: 'Get Available Models',
        url: `${NODE_BACKEND_URL}/api/models`,
        method: 'GET'
    },
    {
        name: 'Chat Endpoint Test',
        url: `${NODE_BACKEND_URL}/api/chat`,
        method: 'POST',
        data: {
            message: 'Hello, can you help me with Python coding?',
            context: 'Testing the AI chat functionality',
            userId: 'test-user-123'
        }
    },
    {
        name: 'Code Completion Test',
        url: `${NODE_BACKEND_URL}/api/completion`,
        method: 'POST',
        data: {
            code: 'def hello_world():\n    print("Hello, ")',
            position: 35,
            language: 'python',
            context: 'Simple Python function completion'
        }
    },
    {
        name: 'Direct Python Chat Test',
        url: `${PYTHON_BACKEND_URL}/chat`,
        method: 'POST',
        data: {
            message: 'What is Python?',
            temperature: 0.7,
            max_tokens: 100
        }
    },
    {
        name: 'Direct Python Completion Test',
        url: `${PYTHON_BACKEND_URL}/completion`,
        method: 'POST',
        data: {
            code: 'import numpy as np\nx = np.',
            position: 21,
            language: 'python',
            temperature: 0.2,
            max_tokens: 50,
            num_suggestions: 3
        }
    }
];

async function runTest(test) {
    try {
        console.log(`\n🧪 Running: ${test.name}`);
        console.log(`📍 ${test.method} ${test.url}`);

        const startTime = Date.now();
        let response;

        if (test.method === 'GET') {
            response = await axios.get(test.url, { timeout: 10000 });
        } else {
            response = await axios.post(test.url, test.data, { timeout: 10000 });
        }

        const duration = Date.now() - startTime;

        console.log(`✅ Success! (${duration}ms)`);
        console.log(`📊 Status: ${response.status}`);
        
        // Log relevant response data
        if (response.data) {
            if (response.data.message) {
                console.log(`💬 Message: ${response.data.message.substring(0, 100)}${response.data.message.length > 100 ? '...' : ''}`);
            }
            if (response.data.completions) {
                console.log(`🔧 Completions: ${response.data.completions.length} suggestions`);
                response.data.completions.forEach((comp, idx) => {
                    console.log(`   ${idx + 1}. ${comp.substring(0, 50)}${comp.length > 50 ? '...' : ''}`);
                });
            }
            if (response.data.models) {
                console.log(`🤖 Models: ${response.data.models.join(', ')}`);
            }
            if (response.data.status) {
                console.log(`📈 Status: ${response.data.status}`);
            }
            if (response.data.model) {
                console.log(`🧠 Model: ${response.data.model}`);
            }
        }

        return { success: true, duration, response: response.data };

    } catch (error) {
        console.log(`❌ Failed!`);
        
        if (error.code === 'ECONNREFUSED') {
            console.log(`🔌 Connection refused - service may not be running`);
        } else if (error.code === 'ECONNABORTED') {
            console.log(`⏰ Request timed out`);
        } else if (error.response) {
            console.log(`📛 HTTP ${error.response.status}: ${error.response.statusText}`);
            if (error.response.data && error.response.data.message) {
                console.log(`💔 Error: ${error.response.data.message}`);
            }
        } else {
            console.log(`💥 Error: ${error.message}`);
        }

        return { success: false, error: error.message };
    }
}

async function checkServices() {
    console.log('🔍 Checking service availability...\n');

    // Check Node.js backend
    try {
        await axios.get(`${NODE_BACKEND_URL}/api/health`, { timeout: 3000 });
        console.log('✅ Node.js backend (port 3000) is running');
    } catch (error) {
        console.log('❌ Node.js backend (port 3000) is not responding');
        console.log('💡 Start it with: cd example-backend && npm start');
    }

    // Check Python backend
    try {
        await axios.get(`${PYTHON_BACKEND_URL}/health`, { timeout: 3000 });
        console.log('✅ Python backend (port 3001) is running');
    } catch (error) {
        console.log('❌ Python backend (port 3001) is not responding');
        console.log('💡 Start it with: cd qwen-backend && start.bat');
    }

    console.log('');
}

async function runAllTests() {
    console.log('🚀 AI Agent Extension Integration Tests');
    console.log('=====================================');

    await checkServices();

    const results = [];
    let passed = 0;
    let failed = 0;

    for (const test of tests) {
        const result = await runTest(test);
        results.push({ test: test.name, ...result });
        
        if (result.success) {
            passed++;
        } else {
            failed++;
        }

        // Small delay between tests
        await new Promise(resolve => setTimeout(resolve, 500));
    }

    // Summary
    console.log('\n\n📋 Test Summary');
    console.log('===============');
    console.log(`✅ Passed: ${passed}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`📊 Total: ${tests.length}`);

    if (failed > 0) {
        console.log('\n🔧 Troubleshooting Tips:');
        console.log('- Ensure both Node.js and Python backends are running');
        console.log('- Check that ports 3000 and 3001 are not blocked');
        console.log('- Verify Python dependencies are installed (pip install -r requirements.txt)');
        console.log('- Check backend logs for error details');
    }

    // Detailed results
    console.log('\n📈 Detailed Results:');
    results.forEach((result, idx) => {
        const status = result.success ? '✅' : '❌';
        const duration = result.duration ? `(${result.duration}ms)` : '';
        console.log(`${idx + 1}. ${status} ${result.test} ${duration}`);
    });

    console.log('\n🎉 Integration test complete!');
    
    process.exit(failed > 0 ? 1 : 0);
}

// Handle interruption gracefully
process.on('SIGINT', () => {
    console.log('\n\n⏹️ Tests interrupted by user');
    process.exit(1);
});

// Run the tests
if (require.main === module) {
    runAllTests().catch(error => {
        console.error('\n💥 Unexpected error:', error);
        process.exit(1);
    });
}