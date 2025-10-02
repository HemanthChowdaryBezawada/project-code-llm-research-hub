@echo off
echo Starting Qwen AI Backend Service...

REM Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python is not installed or not in PATH
    echo Please install Python 3.8+ and try again
    pause
    exit /b 1
)

REM Check if virtual environment exists
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
echo Activating virtual environment...
call venv\Scripts\activate.bat

REM Install requirements
echo Installing requirements...
pip install -r requirements.txt

REM Start the service
echo Starting Qwen backend service on http://localhost:3001
echo Press Ctrl+C to stop the service
echo Note: Starting with Flask service (works without AI libraries)
echo For AI functionality, install: torch, transformers
python simple_flask_service.py

pause