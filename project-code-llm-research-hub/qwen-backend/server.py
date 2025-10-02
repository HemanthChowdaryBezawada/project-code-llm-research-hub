#!/usr/bin/env python3
"""
Qwen AI Coder Backend Server
A Flask-based backend server that integrates with Qwen AI Coder models
for chat and code completion functionality.
"""

import os
import json
import time
import logging
from typing import Dict, List, Optional, Any
from dataclasses import dataclass
from datetime import datetime

from flask import Flask, request, jsonify
from flask_cors import CORS
from transformers import pipeline, AutoTokenizer, AutoModelForCausalLM
import torch

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

# Configuration
MODEL_NAME = "Qwen/Qwen3-Coder-30B-A3B-Instruct"
MAX_LENGTH = 512
TEMPERATURE = 0.7
TOP_P = 0.95
MAX_NEW_TOKENS = 100

@dataclass
class ChatMessage:
    role: str
    content: str
    timestamp: float

class QwenAIService:
    """Service class for handling Qwen AI model interactions"""
    
    def __init__(self):
        self.model = None
        self.tokenizer = None
        self.chat_pipeline = None
        self.conversations: Dict[str, List[ChatMessage]] = {}
        self.model_loaded = False
        
    def load_model(self):
        """Load the Qwen AI model and tokenizer"""
        try:
            logger.info(f"Loading Qwen model: {MODEL_NAME}")
            
            # Check if CUDA is available
            device = "cuda" if torch.cuda.is_available() else "cpu"
            logger.info(f"Using device: {device}")
            
            # Load tokenizer and model
            self.tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
            self.model = AutoModelForCausalLM.from_pretrained(
                MODEL_NAME,
                torch_dtype=torch.float16 if device == "cuda" else torch.float32,
                device_map="auto" if device == "cuda" else None,
                low_cpu_mem_usage=True
            )
            
            # Create chat pipeline
            self.chat_pipeline = pipeline(
                "text-generation",
                model=self.model,
                tokenizer=self.tokenizer,
                torch_dtype=torch.float16 if device == "cuda" else torch.float32,
                device_map="auto" if device == "cuda" else None
            )
            
            self.model_loaded = True
            logger.info("Qwen model loaded successfully!")
            
        except Exception as e:
            logger.error(f"Failed to load model: {str(e)}")
            self.model_loaded = False
            raise
    
    def generate_chat_response(self, message: str, context: Optional[str] = None, user_id: str = "default") -> str:
        """Generate a chat response using Qwen AI"""
        if not self.model_loaded:
            raise RuntimeError("Model not loaded")
        
        try:
            # Get or create conversation history
            if user_id not in self.conversations:
                self.conversations[user_id] = []
            
            conversation = self.conversations[user_id]
            
            # Add user message to conversation
            conversation.append(ChatMessage(role="user", content=message, timestamp=time.time()))
            
            # Prepare messages for the model
            messages = []
            
            # Add system prompt for coding assistant
            messages.append({
                "role": "system", 
                "content": "You are Qwen, a helpful AI coding assistant. Provide clear, concise, and accurate responses to programming questions and requests. Focus on being practical and helpful."
            })
            
            # Add recent conversation history (last 5 messages)
            recent_messages = conversation[-5:]
            for msg in recent_messages:
                messages.append({"role": msg.role, "content": msg.content})
            
            # Add context if provided
            if context:
                messages[-1]["content"] = f"{messages[-1]['content']}\n\nContext: {context}"
            
            # Generate response
            response = self.chat_pipeline(
                messages,
                max_new_tokens=MAX_NEW_TOKENS,
                temperature=TEMPERATURE,
                top_p=TOP_P,
                do_sample=True,
                return_full_text=False
            )
            
            # Extract the generated text
            ai_response = response[0]['generated_text'].strip()
            
            # Add AI response to conversation
            conversation.append(ChatMessage(role="assistant", content=ai_response, timestamp=time.time()))
            
            # Keep only last 10 messages
            if len(conversation) > 10:
                self.conversations[user_id] = conversation[-10:]
            
            return ai_response
            
        except Exception as e:
            logger.error(f"Error generating chat response: {str(e)}")
            return f"I apologize, but I encountered an error while processing your request: {str(e)}"
    
    def generate_code_completion(self, code_context: str, cursor_position: int, language: str = "python") -> List[str]:
        """Generate code completion suggestions"""
        if not self.model_loaded:
            raise RuntimeError("Model not loaded")
        
        try:
            # Split context at cursor position
            before_cursor = code_context[:cursor_position]
            after_cursor = code_context[cursor_position:]
            
            # Create completion prompt
            prompt = f"<|fim_prefix|>{before_cursor}<|fim_suffix|>{after_cursor}<|fim_middle|>"
            
            # Generate completion
            inputs = self.tokenizer.encode(prompt, return_tensors="pt")
            
            with torch.no_grad():
                outputs = self.model.generate(
                    inputs,
                    max_new_tokens=50,
                    temperature=0.2,
                    top_p=0.95,
                    do_sample=True,
                    num_return_sequences=3,
                    pad_token_id=self.tokenizer.eos_token_id
                )
            
            # Decode completions
            completions = []
            for output in outputs:
                completion = self.tokenizer.decode(output[len(inputs[0]):], skip_special_tokens=True)
                if completion.strip():
                    completions.append(completion.strip())
            
            return completions[:3]  # Return top 3 suggestions
            
        except Exception as e:
            logger.error(f"Error generating code completion: {str(e)}")
            return []

# Initialize AI service
ai_service = QwenAIService()

@app.before_first_request
def initialize_model():
    """Initialize the model on first request"""
    try:
        ai_service.load_model()
    except Exception as e:
        logger.error(f"Failed to initialize model: {str(e)}")

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'ok',
        'message': 'Qwen AI Backend Server is running',
        'model_loaded': ai_service.model_loaded,
        'model_name': MODEL_NAME,
        'timestamp': datetime.now().isoformat()
    })

@app.route('/api/models', methods=['GET'])
def get_models():
    """Get available models"""
    return jsonify({
        'models': [
            'Qwen3-Coder-30B-A3B-Instruct',
            'qwen-coder'
        ]
    })

@app.route('/api/chat', methods=['POST'])
def chat():
    """Chat endpoint for conversational AI"""
    try:
        data = request.get_json()
        
        if not data or 'message' not in data:
            return jsonify({
                'error': 'Message is required',
                'status': 'error',
                'timestamp': time.time()
            }), 400
        
        message = data['message']
        context = data.get('context', None)
        user_id = data.get('userId', 'default')
        
        logger.info(f"Chat request from {user_id}: {message[:100]}...")
        
        # Generate response
        ai_response = ai_service.generate_chat_response(message, context, user_id)
        
        return jsonify({
            'message': ai_response,
            'status': 'success',
            'timestamp': time.time(),
            'model': MODEL_NAME
        })
        
    except Exception as e:
        logger.error(f"Error in chat endpoint: {str(e)}")
        return jsonify({
            'error': 'Internal server error',
            'message': str(e),
            'status': 'error',
            'timestamp': time.time()
        }), 500

@app.route('/api/completion', methods=['POST'])
def code_completion():
    """Code completion endpoint"""
    try:
        data = request.get_json()
        
        if not data or 'code' not in data:
            return jsonify({
                'error': 'Code context is required',
                'status': 'error',
                'timestamp': time.time()
            }), 400
        
        code_context = data['code']
        cursor_position = data.get('position', len(code_context))
        language = data.get('language', 'python')
        
        logger.info(f"Code completion request for {language}, position {cursor_position}")
        
        # Generate completions
        completions = ai_service.generate_code_completion(code_context, cursor_position, language)
        
        return jsonify({
            'completions': completions,
            'status': 'success',
            'timestamp': time.time(),
            'model': MODEL_NAME
        })
        
    except Exception as e:
        logger.error(f"Error in completion endpoint: {str(e)}")
        return jsonify({
            'error': 'Internal server error',
            'message': str(e),
            'status': 'error',
            'timestamp': time.time()
        }), 500

@app.route('/api/conversation/<user_id>', methods=['GET'])
def get_conversation(user_id):
    """Get conversation history for a user"""
    conversation = ai_service.conversations.get(user_id, [])
    
    return jsonify({
        'conversation': [
            {'role': msg.role, 'content': msg.content, 'timestamp': msg.timestamp}
            for msg in conversation
        ],
        'length': len(conversation),
        'status': 'success'
    })

@app.route('/api/conversation/<user_id>', methods=['DELETE'])
def clear_conversation(user_id):
    """Clear conversation history for a user"""
    if user_id in ai_service.conversations:
        del ai_service.conversations[user_id]
    
    return jsonify({
        'message': 'Conversation cleared',
        'status': 'success'
    })

@app.errorhandler(404)
def not_found(error):
    return jsonify({
        'error': 'Not found',
        'message': f'Endpoint {request.method} {request.path} not found',
        'status': 'error',
        'timestamp': time.time()
    }), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({
        'error': 'Internal server error',
        'message': str(error),
        'status': 'error',
        'timestamp': time.time()
    }), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 3001))
    debug = os.environ.get('DEBUG', 'false').lower() == 'true'
    
    print(f"🤖 Qwen AI Backend Server starting on port {port}")
    print(f"📋 Health check: http://localhost:{port}/api/health")
    print(f"💬 Chat endpoint: POST http://localhost:{port}/api/chat")
    print(f"🔧 Completion endpoint: POST http://localhost:{port}/api/completion")
    print(f"📝 Models endpoint: GET http://localhost:{port}/api/models")
    print("========================================")
    
    app.run(host='0.0.0.0', port=port, debug=debug)