#!/usr/bin/env python3
"""
Simple Flask-based Qwen AI Backend Service
Provides code completion and chat functionality using Qwen AI models
"""

import os
import json
import logging
from datetime import datetime
from flask import Flask, request, jsonify
from flask_cors import CORS

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Try to import AI dependencies
HAS_TRANSFORMERS = False
try:
    import torch
    from transformers import AutoTokenizer, AutoModelForCausalLM, pipeline
    HAS_TRANSFORMERS = True
    logger.info("✅ Transformers library found")
except ImportError as e:
    logger.warning(f"⚠️ AI libraries not found: {e}")
    logger.warning("Running in mock mode - install requirements for AI functionality")

app = Flask(__name__)
CORS(app)

# Global variables for model
model = None
tokenizer = None
chat_pipeline = None
model_initialized = False

def initialize_model():
    """Initialize the Qwen model if transformers is available"""
    global model, tokenizer, chat_pipeline, model_initialized
    
    if not HAS_TRANSFORMERS:
        logger.info("🤖 Running in mock mode - AI libraries not available")
        return False
    
    try:
        model_name = "Qwen/Qwen2.5-Coder-3B-Instruct"
        logger.info(f"Loading model: {model_name}")
        
        # Use CPU by default for easier setup
        device = "cpu"
        logger.info(f"Using device: {device}")
        
        # Load tokenizer
        tokenizer = AutoTokenizer.from_pretrained(
            model_name,
            trust_remote_code=True
        )
        
        # Load model
        model = AutoModelForCausalLM.from_pretrained(
            model_name,
            torch_dtype=torch.float32,  # Use float32 for CPU
            trust_remote_code=True,
            device_map="cpu"
        )
        
        # Create pipeline
        chat_pipeline = pipeline(
            "text-generation",
            model=model,
            tokenizer=tokenizer,
            device=-1,  # CPU
            return_full_text=False
        )
        
        model_initialized = True
        logger.info("✅ Model initialized successfully!")
        return True
        
    except Exception as e:
        logger.error(f"❌ Failed to initialize model: {e}")
        return False

def generate_mock_response(message, context=None):
    """Generate mock responses when AI is not available"""
    responses = {
        "hello": "Hello! I'm your AI coding assistant. How can I help you today? (Note: Running in mock mode)",
        "python": "Python is a great programming language! Here are some tips... (Mock response - install AI dependencies for real responses)",
        "javascript": "JavaScript is versatile for web development! (Mock response)",
        "code": "I'd be happy to help with your code! Please share what you're working on. (Mock response)",
        "function": "Functions are reusable blocks of code. Here's how to create them... (Mock response)",
        "error": "I can help debug that error. Can you share the error message? (Mock response)",
        "default": "That's interesting! I'd be happy to help with that coding question. (Mock response - install transformers for AI responses)"
    }
    
    message_lower = message.lower()
    for keyword, response in responses.items():
        if keyword in message_lower:
            return response
    
    return responses["default"]

def generate_mock_completions(code, position, language):
    """Generate mock code completions"""
    completions = []
    
    if language == "python":
        if ".py" in code or "def " in code:
            completions = ["print()", "len()", "str()", "int()"]
        else:
            completions = ["# TODO: implement", "pass", "return None"]
    elif language in ["javascript", "typescript"]:
        completions = ["console.log()", "const ", "function ", "return "]
    else:
        completions = ["// TODO", "/* comment */", "return;"]
    
    return [f"{comp} /* Mock completion - install AI dependencies */" for comp in completions[:3]]

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        "status": "healthy",
        "service": "qwen-backend",
        "timestamp": int(datetime.now().timestamp() * 1000),
        "ai_enabled": model_initialized
    })

@app.route('/models', methods=['GET'])
def get_models():
    """Get available models"""
    if model_initialized:
        return jsonify({
            "models": ["Qwen/Qwen2.5-Coder-3B-Instruct"],
            "current_model": "Qwen/Qwen2.5-Coder-3B-Instruct"
        })
    else:
        return jsonify({
            "models": ["mock-model"],
            "current_model": "mock-model"
        })

@app.route('/chat', methods=['POST'])
def chat_endpoint():
    """Chat completion endpoint"""
    try:
        data = request.get_json()
        message = data.get('message', '')
        context = data.get('context')
        temperature = data.get('temperature', 0.7)
        max_tokens = data.get('max_tokens', 500)
        
        if not message:
            return jsonify({"error": "Message is required"}), 400
        
        logger.info(f"Chat request: {message[:50]}...")
        
        if model_initialized and chat_pipeline:
            try:
                # Format prompt for Qwen
                prompt = f"User: {message}\nAssistant:"
                if context:
                    prompt = f"Context: {context}\n\n{prompt}"
                
                # Generate response
                outputs = chat_pipeline(
                    prompt,
                    max_new_tokens=min(max_tokens, 500),
                    temperature=temperature,
                    do_sample=True,
                    pad_token_id=tokenizer.eos_token_id,
                    eos_token_id=tokenizer.eos_token_id
                )
                
                response_text = outputs[0]['generated_text'].strip()
                # Clean up the response
                response_text = response_text.replace("Assistant:", "").strip()
                
                return jsonify({
                    "message": response_text,
                    "status": "success",
                    "timestamp": int(datetime.now().timestamp() * 1000),
                    "model": "Qwen/Qwen2.5-Coder-3B-Instruct"
                })
                
            except Exception as e:
                logger.error(f"AI generation error: {e}")
                # Fall back to mock response
                pass
        
        # Use mock response
        response_text = generate_mock_response(message, context)
        
        return jsonify({
            "message": response_text,
            "status": "success",
            "timestamp": int(datetime.now().timestamp() * 1000),
            "model": "mock-model"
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
        context = data.get('context')
        temperature = data.get('temperature', 0.2)
        max_tokens = data.get('max_tokens', 100)
        num_suggestions = data.get('num_suggestions', 3)
        
        logger.info(f"Completion request for {language}")
        
        if model_initialized and chat_pipeline:
            try:
                # Simple completion prompt
                before_cursor = code[:position]
                prompt = f"# Complete this {language} code:\n{before_cursor}"
                
                # Generate completions
                outputs = chat_pipeline(
                    prompt,
                    max_new_tokens=min(max_tokens, 100),
                    temperature=temperature,
                    do_sample=True,
                    num_return_sequences=min(num_suggestions, 3)
                )
                
                completions = []
                for output in outputs:
                    completion = output['generated_text'].strip()
                    if completion and len(completion) > 2:
                        completions.append(completion)
                
                return jsonify({
                    "completions": completions[:num_suggestions],
                    "status": "success",
                    "timestamp": int(datetime.now().timestamp() * 1000),
                    "model": "Qwen/Qwen2.5-Coder-3B-Instruct"
                })
                
            except Exception as e:
                logger.error(f"AI completion error: {e}")
                # Fall back to mock completions
                pass
        
        # Use mock completions
        completions = generate_mock_completions(code, position, language)
        
        return jsonify({
            "completions": completions,
            "status": "success", 
            "timestamp": int(datetime.now().timestamp() * 1000),
            "model": "mock-model"
        })
        
    except Exception as e:
        logger.error(f"Completion endpoint error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/status', methods=['GET'])
def status_endpoint():
    """Get service status"""
    return jsonify({
        "initialized": model_initialized,
        "ai_enabled": model_initialized,
        "timestamp": int(datetime.now().timestamp() * 1000)
    })

if __name__ == '__main__':
    # Try to initialize model
    logger.info("🚀 Starting Qwen Flask Backend Service")
    
    # Initialize model in a separate thread to avoid blocking
    import threading
    def init_model():
        initialize_model()
    
    # Start model initialization in background
    init_thread = threading.Thread(target=init_model)
    init_thread.daemon = True
    init_thread.start()
    
    # Start Flask server
    logger.info("🌐 Starting Flask server on http://localhost:3001")
    logger.info("📝 Note: Model initialization happening in background")
    logger.info("🔧 Use /health to check if AI is ready")
    
    app.run(host='127.0.0.1', port=3001, debug=False)