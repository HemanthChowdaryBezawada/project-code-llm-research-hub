#!/usr/bin/env python3
"""
Lightweight Flask-based AI Backend Service
Provides code completion and chat functionality with smart mock responses
Optimized for systems with limited memory
"""

import os
import json
import logging
import random
from datetime import datetime
from flask import Flask, request, jsonify
from flask_cors import CORS

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

# Smart mock responses for different programming contexts
PROGRAMMING_RESPONSES = {
    "hello": [
        "Hello! I'm your AI coding assistant. How can I help you with your code today?",
        "Hi there! Ready to tackle some programming challenges together?",
        "Hello! I'm here to help with coding, debugging, and development questions."
    ],
    "python": [
        "Python is excellent for data science, web development, and automation. What specifically are you working on?",
        "Great choice with Python! Here are some best practices: use virtual environments, follow PEP 8, and write tests.",
        "Python tip: Use list comprehensions for cleaner code, but don't sacrifice readability for brevity."
    ],
    "javascript": [
        "JavaScript is versatile! For modern JS, consider using const/let, arrow functions, and async/await.",
        "JS tip: Always handle promises properly and use tools like ESLint to catch potential issues.",
        "Modern JavaScript has great features like destructuring, template literals, and modules."
    ],
    "react": [
        "React is powerful for building UIs! Remember to use hooks, keep components small, and manage state effectively.",
        "React best practices: Use functional components, implement proper error boundaries, and optimize with useMemo/useCallback when needed.",
        "For React development, consider using TypeScript for better type safety and developer experience."
    ],
    "debugging": [
        "For debugging, try adding console.log statements, using the debugger, and checking the browser's developer tools.",
        "Common debugging steps: 1) Reproduce the issue, 2) Check the console for errors, 3) Use breakpoints, 4) Test assumptions.",
        "Debugging tip: Start with the error message and trace backwards to find the root cause."
    ],
    "error": [
        "I can help you debug that error! Please share the error message and relevant code.",
        "Error troubleshooting: First, read the error message carefully, then check the line number mentioned.",
        "Common error causes: typos, missing imports, incorrect data types, or scope issues."
    ],
    "function": [
        "Functions should be small, focused, and have clear names. Here's a basic structure: function name(params) { return result; }",
        "Good function practices: single responsibility, descriptive names, consistent parameters, and proper return values.",
        "Consider using arrow functions in JavaScript for cleaner syntax: const myFunc = (param) => { return result; }"
    ],
    "api": [
        "For API development, focus on RESTful design, proper HTTP status codes, and error handling.",
        "API best practices: Use consistent naming, implement authentication, validate inputs, and document endpoints.",
        "Consider using tools like Postman for testing and Swagger for documentation."
    ],
    "database": [
        "Database design tips: normalize your schema, use appropriate indexes, and always validate data before insertion.",
        "For queries, use prepared statements to prevent SQL injection and optimize for your most common operations.",
        "Consider using an ORM like SQLAlchemy (Python) or Sequelize (Node.js) for better code organization."
    ]
}

# Code completion suggestions by language
CODE_COMPLETIONS = {
    "python": [
        "def function_name(self, param):",
        "if __name__ == '__main__':",
        "try:\n    # your code\nexcept Exception as e:",
        "for item in items:",
        "with open('file.txt', 'r') as f:",
        "import pandas as pd",
        "return None",
        "print(f'Value: {value}')",
        "class ClassName:",
        "# TODO: implement this"
    ],
    "javascript": [
        "function functionName() {",
        "const result = await fetch(",
        "console.log('Debug:', variable);",
        "if (condition) {",
        "for (let i = 0; i < array.length; i++) {",
        "const handleClick = (event) => {",
        "return new Promise((resolve, reject) => {",
        "try { ... } catch (error) {",
        "export default ComponentName;",
        "// TODO: implement"
    ],
    "typescript": [
        "interface InterfaceName {",
        "type TypeName = string | number;",
        "const variable: string = '';",
        "function functionName(): Promise<void> {",
        "export class ClassName {",
        "import { Component } from 'library';",
        "as const;",
        "satisfies TypeName;",
        "?. // optional chaining",
        "?? // nullish coalescing"
    ],
    "html": [
        "<div className='container'>",
        "<input type='text' placeholder='' />",
        "<button onClick={handleClick}>",
        "<img src='' alt='' />",
        "<a href='#' target='_blank'>",
        "<!-- TODO: add content -->",
        "<form onSubmit={handleSubmit}>",
        "<ul><li></li></ul>",
        "<header><nav></nav></header>",
        "<section><article></article></section>"
    ],
    "css": [
        "display: flex;",
        "justify-content: center;",
        "align-items: center;",
        "margin: 0 auto;",
        "border-radius: 4px;",
        "box-shadow: 0 2px 4px rgba(0,0,0,0.1);",
        "transition: all 0.3s ease;",
        "position: relative;",
        "z-index: 1;",
        "/* TODO: style this */"
    ]
}

def generate_smart_response(message, context=None):
    """Generate contextually relevant responses"""
    message_lower = message.lower()
    
    # Check for specific programming topics
    for topic, responses in PROGRAMMING_RESPONSES.items():
        if topic in message_lower:
            return random.choice(responses)
    
    # Default helpful responses based on context
    if any(word in message_lower for word in ['help', 'how', 'what', 'why']):
        return "I'm here to help! Could you provide more details about what you're working on? The more specific you are, the better I can assist you."
    
    if any(word in message_lower for word in ['code', 'implement', 'build', 'create']):
        return "Great! I love helping with code. What programming language are you using and what are you trying to build?"
    
    if any(word in message_lower for word in ['fix', 'broken', 'not working', 'issue']):
        return "Let's troubleshoot this together. Can you share the specific error message or describe what's not working as expected?"
    
    # Generic but helpful response
    return "I'd be happy to help with your programming question! Could you provide more details about what you're working on?"

def generate_smart_completions(code, position, language):
    """Generate relevant code completions based on context"""
    completions = CODE_COMPLETIONS.get(language, ["// TODO", "/* implement */", "return;"])
    
    # Analyze the code context for better suggestions
    before_cursor = code[:position].lower()
    
    if language == "python":
        if "def " in before_cursor:
            return ["return None", "pass", "raise NotImplementedError()"]
        elif "if " in before_cursor:
            return ["pass", "return True", "break"]
        elif "class " in before_cursor:
            return ["def __init__(self):", "pass", "def __str__(self):"]
    elif language in ["javascript", "typescript"]:
        if "function" in before_cursor:
            return ["return;", "console.log();", "throw new Error();"]
        elif "const" in before_cursor:
            return ["= null;", "= [];", "= {};"]
        elif ".map(" in before_cursor:
            return ["(item) => item", "(item, index) => item", "item => item.id"]
    
    # Return random selections from available completions
    return random.sample(completions, min(3, len(completions)))

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        "status": "healthy",
        "service": "lightweight-qwen-backend",
        "timestamp": int(datetime.now().timestamp() * 1000),
        "ai_enabled": True,
        "mode": "smart_mock"
    })

@app.route('/models', methods=['GET'])
def get_models():
    """Get available models"""
    return jsonify({
        "models": ["smart-mock-model"],
        "current_model": "smart-mock-model"
    })

@app.route('/chat', methods=['POST'])
def chat_endpoint():
    """Chat completion endpoint"""
    try:
        data = request.get_json()
        message = data.get('message', '')
        context = data.get('context')
        
        if not message:
            return jsonify({"error": "Message is required"}), 400
        
        logger.info(f"Chat request: {message[:50]}...")
        
        # Generate smart response
        response_text = generate_smart_response(message, context)
        
        return jsonify({
            "message": response_text,
            "status": "success",
            "timestamp": int(datetime.now().timestamp() * 1000),
            "model": "smart-mock-model"
        })
        
    except Exception as e:
        logger.error(f"Chat endpoint error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/completion', methods=['POST'])
def completion_endpoint():
    """Code completion endpoint"""
    try:
        data = request.get_json()
        code = data.get('code', '')
        position = data.get('position', 0)
        language = data.get('language', 'text')
        
        logger.info(f"Completion request for {language}")
        
        # Generate smart completions
        completions = generate_smart_completions(code, position, language)
        
        return jsonify({
            "completions": completions,
            "status": "success", 
            "timestamp": int(datetime.now().timestamp() * 1000),
            "model": "smart-mock-model"
        })
        
    except Exception as e:
        logger.error(f"Completion endpoint error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/status', methods=['GET'])
def status_endpoint():
    """Get service status"""
    return jsonify({
        "initialized": True,
        "ai_enabled": True,
        "mode": "smart_mock",
        "timestamp": int(datetime.now().timestamp() * 1000)
    })

if __name__ == '__main__':
    logger.info("🚀 Starting Lightweight AI Backend Service")
    logger.info("🤖 Running in Smart Mock Mode (Memory Optimized)")
    logger.info("🌐 Starting Flask server on http://localhost:3001")
    logger.info("💡 This version provides intelligent responses without loading heavy AI models")
    
    app.run(host='127.0.0.1', port=3001, debug=False)