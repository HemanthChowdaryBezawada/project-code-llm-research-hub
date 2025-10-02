#!/usr/bin/env python3
"""
Qwen AI Backend Service
Provides code completion and chat functionality using Qwen AI models
"""

import os
import sys
import json
import logging
import asyncio
from typing import List, Dict, Optional, Any
from datetime import datetime
from dataclasses import dataclass, asdict
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import torch

# Add transformers import
try:
    from transformers import (
        AutoTokenizer, 
        AutoModelForCausalLM, 
        pipeline,
        TextGenerationPipeline
    )
    HAS_TRANSFORMERS = True
except ImportError:
    print("Warning: transformers library not found. Install with: pip install transformers torch")
    HAS_TRANSFORMERS = False

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Request/Response Models
class ChatRequest(BaseModel):
    message: str
    context: Optional[str] = None
    userId: Optional[str] = None
    temperature: float = 0.7
    max_tokens: int = 500

class CompletionRequest(BaseModel):
    code: str
    position: int
    language: str
    context: Optional[str] = None
    temperature: float = 0.2
    max_tokens: int = 100
    num_suggestions: int = 3

class ChatResponse(BaseModel):
    message: str
    status: str = "success"
    timestamp: int
    model: str

class CompletionResponse(BaseModel):
    completions: List[str]
    status: str = "success"
    timestamp: int
    model: str

@dataclass
class ModelConfig:
    model_name: str = "Qwen/Qwen2.5-Coder-3B-Instruct"
    device: str = "auto"
    torch_dtype: str = "auto"
    use_fast_tokenizer: bool = True
    trust_remote_code: bool = True
    max_memory_gb: int = 8

class QwenService:
    """Service class for Qwen AI model interactions"""
    
    def __init__(self, config: ModelConfig = None):
        self.config = config or ModelConfig()
        self.model = None
        self.tokenizer = None
        self.chat_pipeline = None
        self.completion_pipeline = None
        self.is_initialized = False
        
    async def initialize(self):
        """Initialize the Qwen models asynchronously"""
        if not HAS_TRANSFORMERS:
            raise ImportError("transformers library is required but not installed")
            
        try:
            logger.info(f"Initializing Qwen service with model: {self.config.model_name}")
            
            # Determine device
            if self.config.device == "auto":
                device = "cuda" if torch.cuda.is_available() else "cpu"
            else:
                device = self.config.device
                
            logger.info(f"Using device: {device}")
            
            # Determine torch dtype
            if self.config.torch_dtype == "auto":
                torch_dtype = torch.float16 if device == "cuda" else torch.float32
            else:
                torch_dtype = getattr(torch, self.config.torch_dtype)
            
            # Load tokenizer
            logger.info("Loading tokenizer...")
            self.tokenizer = AutoTokenizer.from_pretrained(
                self.config.model_name,
                use_fast=self.config.use_fast_tokenizer,
                trust_remote_code=self.config.trust_remote_code
            )
            
            # Ensure tokenizer has a pad token
            if self.tokenizer.pad_token is None:
                self.tokenizer.pad_token = self.tokenizer.eos_token
            
            # Load model
            logger.info("Loading model...")
            self.model = AutoModelForCausalLM.from_pretrained(
                self.config.model_name,
                torch_dtype=torch_dtype,
                device_map=device if device != "cpu" else None,
                trust_remote_code=self.config.trust_remote_code,
                low_cpu_mem_usage=True
            )
            
            if device == "cpu":
                self.model = self.model.to(device)
            
            # Create pipelines
            logger.info("Creating pipelines...")
            
            # Chat pipeline
            self.chat_pipeline = pipeline(
                "text-generation",
                model=self.model,
                tokenizer=self.tokenizer,
                device=0 if device == "cuda" else -1,
                do_sample=True,
                return_full_text=False
            )
            
            # Completion pipeline (same as chat but with different default settings)
            self.completion_pipeline = self.chat_pipeline
            
            self.is_initialized = True
            logger.info("Qwen service initialized successfully!")
            
        except Exception as e:
            logger.error(f"Failed to initialize Qwen service: {e}")
            raise
    
    def format_chat_prompt(self, message: str, context: Optional[str] = None) -> str:
        """Format a message for chat completion"""
        if context:
            return f"Context: {context}\n\nUser: {message}\nAssistant:"
        else:
            return f"User: {message}\nAssistant:"
    
    def format_code_completion_prompt(self, code: str, position: int, language: str, context: Optional[str] = None) -> str:
        """Format code for completion"""
        before_cursor = code[:position]
        after_cursor = code[position:]
        
        # Create a fill-in-the-middle style prompt
        prompt = f"# Language: {language}\n"
        if context:
            prompt += f"# Context:\n{context}\n\n"
        
        prompt += f"# Complete the following code:\n{before_cursor}"
        
        return prompt
    
    async def generate_chat_response(self, request: ChatRequest) -> ChatResponse:
        """Generate a chat response using Qwen"""
        if not self.is_initialized:
            raise HTTPException(status_code=503, detail="Service not initialized")
        
        try:
            # Format prompt
            prompt = self.format_chat_prompt(request.message, request.context)
            
            # Generate response
            logger.info(f"Generating chat response for: {request.message[:50]}...")
            
            # Use the pipeline for generation
            outputs = self.chat_pipeline(
                prompt,
                max_new_tokens=request.max_tokens,
                temperature=request.temperature,
                do_sample=True,
                pad_token_id=self.tokenizer.eos_token_id,
                eos_token_id=self.tokenizer.eos_token_id,
                num_return_sequences=1
            )
            
            # Extract the generated text
            response_text = outputs[0]['generated_text'].strip()
            
            # Clean up the response
            response_text = self.clean_chat_response(response_text)
            
            return ChatResponse(
                message=response_text,
                timestamp=int(datetime.now().timestamp() * 1000),
                model=self.config.model_name
            )
            
        except Exception as e:
            logger.error(f"Error generating chat response: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to generate response: {str(e)}")
    
    async def generate_code_completions(self, request: CompletionRequest) -> CompletionResponse:
        """Generate code completions using Qwen"""
        if not self.is_initialized:
            raise HTTPException(status_code=503, detail="Service not initialized")
        
        try:
            # Format prompt for code completion
            prompt = self.format_code_completion_prompt(
                request.code, request.position, request.language, request.context
            )
            
            logger.info(f"Generating code completions for {request.language}...")
            
            # Generate completions
            outputs = self.completion_pipeline(
                prompt,
                max_new_tokens=request.max_tokens,
                temperature=request.temperature,
                do_sample=True,
                pad_token_id=self.tokenizer.eos_token_id,
                eos_token_id=self.tokenizer.eos_token_id,
                num_return_sequences=min(request.num_suggestions, 5)  # Limit to 5 max
            )
            
            # Process completions
            completions = []
            for output in outputs:
                completion = output['generated_text'].strip()
                completion = self.clean_code_completion(completion, request.language)
                if completion and len(completion) > 2:  # Only include meaningful completions
                    completions.append(completion)
            
            # Remove duplicates while preserving order
            seen = set()
            unique_completions = []
            for completion in completions:
                if completion not in seen:
                    seen.add(completion)
                    unique_completions.append(completion)
            
            return CompletionResponse(
                completions=unique_completions[:request.num_suggestions],
                timestamp=int(datetime.now().timestamp() * 1000),
                model=self.config.model_name
            )
            
        except Exception as e:
            logger.error(f"Error generating code completions: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to generate completions: {str(e)}")
    
    def clean_chat_response(self, response: str) -> str:
        """Clean up chat response text"""
        # Remove common artifacts
        response = response.replace("Assistant:", "").strip()
        response = response.replace("User:", "").strip()
        
        # Remove trailing incomplete sentences
        sentences = response.split('.')
        if len(sentences) > 1 and len(sentences[-1].strip()) < 10:
            response = '.'.join(sentences[:-1]) + '.'
        
        return response
    
    def clean_code_completion(self, completion: str, language: str) -> str:
        """Clean up code completion text"""
        # Remove common prefixes/suffixes
        completion = completion.strip()
        
        # Remove language markers if present
        if completion.startswith(f"# Language: {language}"):
            lines = completion.split('\n')
            completion = '\n'.join(lines[1:]).strip()
        
        # Remove completion markers
        completion = completion.replace("# Complete the following code:", "").strip()
        completion = completion.replace("# Context:", "").strip()
        
        # For Python, ensure proper indentation
        if language == "python":
            lines = completion.split('\n')
            # Remove empty lines at the beginning
            while lines and not lines[0].strip():
                lines.pop(0)
            completion = '\n'.join(lines)
        
        return completion
    
    def get_model_info(self) -> Dict[str, Any]:
        """Get information about the loaded model"""
        if not self.is_initialized:
            return {"status": "not_initialized"}
        
        return {
            "status": "initialized",
            "model_name": self.config.model_name,
            "device": str(next(self.model.parameters()).device) if self.model else "unknown",
            "memory_usage": self.get_memory_usage()
        }
    
    def get_memory_usage(self) -> Dict[str, str]:
        """Get current memory usage"""
        memory_info = {}
        
        if torch.cuda.is_available():
            memory_info["cuda_allocated"] = f"{torch.cuda.memory_allocated() / 1024**3:.2f} GB"
            memory_info["cuda_cached"] = f"{torch.cuda.memory_reserved() / 1024**3:.2f} GB"
        
        import psutil
        process = psutil.Process()
        memory_info["ram_usage"] = f"{process.memory_info().rss / 1024**3:.2f} GB"
        
        return memory_info

# Initialize service
qwen_service = QwenService()

# FastAPI app
app = FastAPI(
    title="Qwen AI Backend Service",
    description="Backend service for Qwen AI code completion and chat",
    version="1.0.0"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure this more restrictively in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    """Initialize the service on startup"""
    try:
        await qwen_service.initialize()
        logger.info("Qwen backend service started successfully")
    except Exception as e:
        logger.error(f"Failed to start Qwen service: {e}")
        # Don't exit, allow service to run in degraded mode

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "qwen-backend",
        "timestamp": int(datetime.now().timestamp() * 1000),
        "model_info": qwen_service.get_model_info()
    }

@app.get("/models")
async def get_models():
    """Get available models"""
    return {
        "models": [qwen_service.config.model_name],
        "current_model": qwen_service.config.model_name if qwen_service.is_initialized else None
    }

@app.post("/chat", response_model=ChatResponse)
async def chat_endpoint(request: ChatRequest):
    """Chat completion endpoint"""
    return await qwen_service.generate_chat_response(request)

@app.post("/completion", response_model=CompletionResponse)
async def completion_endpoint(request: CompletionRequest):
    """Code completion endpoint"""
    return await qwen_service.generate_code_completions(request)

@app.get("/status")
async def status_endpoint():
    """Get service status"""
    return {
        "initialized": qwen_service.is_initialized,
        "model_info": qwen_service.get_model_info(),
        "timestamp": int(datetime.now().timestamp() * 1000)
    }

if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description="Qwen AI Backend Service")
    parser.add_argument("--host", default="127.0.0.1", help="Host to bind to")
    parser.add_argument("--port", type=int, default=3001, help="Port to bind to")
    parser.add_argument("--model", default="Qwen/Qwen2.5-Coder-3B-Instruct", help="Model to use")
    parser.add_argument("--device", default="auto", help="Device to use (auto, cpu, cuda)")
    
    args = parser.parse_args()
    
    # Update config
    qwen_service.config.model_name = args.model
    qwen_service.config.device = args.device
    
    logger.info(f"Starting Qwen backend service on {args.host}:{args.port}")
    logger.info(f"Model: {args.model}")
    logger.info(f"Device: {args.device}")
    
    uvicorn.run(
        app,
        host=args.host,
        port=args.port,
        log_level="info"
    )