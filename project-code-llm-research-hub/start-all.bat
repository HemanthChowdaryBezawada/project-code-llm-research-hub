@echo off
echo Starting AI Agent Extension Services...
echo ====================================

REM Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js is not installed or not in PATH
    echo Please install Node.js and try again
    pause
    exit /b 1
)

REM Check if Python is installed  
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python is not installed or not in PATH
    echo Please install Python 3.8+ and try again
    pause
    exit /b 1
)

echo Node.js version:
node --version
echo.
echo Python version:
python --version
echo.

REM Start services in separate windows
echo Starting Python Qwen backend (port 3001)...
start "Qwen Backend" cmd /k "cd qwen-backend && start.bat"

echo Waiting 5 seconds for Python backend to initialize...
timeout /t 5 >nul

echo Starting Node.js backend (port 3000)...
start "Node.js Backend" cmd /k "cd example-backend && npm start"

echo.
echo ✅ All services are starting...
echo ✅ Python Qwen Backend: http://localhost:3001
echo ✅ Node.js Backend: http://localhost:3000
echo.
echo 🔧 To test the integration, run: node test-integration.js
echo 🔧 To install VS Code extension, press F5 in VS Code
echo.
echo Press any key to run integration tests...
pause >nul

echo.
echo Running integration tests...
node test-integration.js

echo.
echo 🎉 All done! You can now use the VS Code extension.
pause