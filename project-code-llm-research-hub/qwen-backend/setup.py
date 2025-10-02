#!/usr/bin/env python3
"""
Setup script for Qwen AI Backend
"""

import subprocess
import sys
import os

def install_requirements():
    """Install Python requirements"""
    try:
        print("📦 Installing Python requirements...")
        subprocess.check_call([sys.executable, "-m", "pip", "install", "-r", "requirements.txt"])
        print("✅ Requirements installed successfully!")
    except subprocess.CalledProcessError as e:
        print(f"❌ Failed to install requirements: {e}")
        sys.exit(1)

def check_pytorch():
    """Check PyTorch installation and GPU availability"""
    try:
        import torch
        print(f"🔥 PyTorch version: {torch.__version__}")
        
        if torch.cuda.is_available():
            print(f"🚀 CUDA available! GPU: {torch.cuda.get_device_name()}")
            print(f"🎮 CUDA version: {torch.version.cuda}")
        else:
            print("💻 CUDA not available, will use CPU")
            
    except ImportError:
        print("❌ PyTorch not installed properly")

def main():
    print("🤖 Qwen AI Backend Setup")
    print("=" * 40)
    
    # Install requirements
    install_requirements()
    
    # Check PyTorch
    check_pytorch()
    
    print("\n🎉 Setup complete!")
    print("To start the server, run:")
    print("  python server.py")

if __name__ == "__main__":
    main()