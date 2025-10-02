import * as vscode from 'vscode';

export interface CodeContext {
    currentLine: string;
    currentFile: string;
    language: string;
    position: vscode.Position;
    precedingLines: string[];
    followingLines: string[];
    imports: string[];
    functions: string[];
    classes: string[];
    variables: string[];
}

export class CodeContextService {
    /**
     * Extract comprehensive code context for AI completion
     * @param document The current text document
     * @param position The cursor position
     * @returns CodeContext object with relevant information
     */
    public extractContext(document: vscode.TextDocument, position: vscode.Position): CodeContext {
        const currentLine = document.lineAt(position.line).text;
        const language = document.languageId;
        
        // Get surrounding lines for context
        const precedingLines = this.getPrecedingLines(document, position, 10);
        const followingLines = this.getFollowingLines(document, position, 5);
        
        // Extract code elements
        const fullText = document.getText();
        const imports = this.extractImports(fullText, language);
        const functions = this.extractFunctions(fullText, language);
        const classes = this.extractClasses(fullText, language);
        const variables = this.extractVariables(fullText, language);
        
        return {
            currentLine,
            currentFile: fullText,
            language,
            position,
            precedingLines,
            followingLines,
            imports,
            functions,
            classes,
            variables
        };
    }
    
    /**
     * Create a compact context string for the AI
     * @param context The extracted code context
     * @returns Formatted context string
     */
    public formatContextForAI(context: CodeContext): string {
        let formattedContext = `// Language: ${context.language}\n\n`;
        
        // Add imports
        if (context.imports.length > 0) {
            formattedContext += `// Imports:\n${context.imports.join('\n')}\n\n`;
        }
        
        // Add class definitions
        if (context.classes.length > 0) {
            formattedContext += `// Classes:\n${context.classes.slice(0, 3).join('\n')}\n\n`;
        }
        
        // Add function definitions
        if (context.functions.length > 0) {
            formattedContext += `// Functions:\n${context.functions.slice(0, 3).join('\n')}\n\n`;
        }
        
        // Add recent context (preceding lines)
        if (context.precedingLines.length > 0) {
            formattedContext += `// Recent code:\n${context.precedingLines.join('\n')}\n`;
        }
        
        return formattedContext;
    }
    
    /**
     * Get the text up to the cursor position for fill-in-the-middle completion
     * @param document The text document
     * @param position The cursor position
     * @returns Text before cursor
     */
    public getTextBeforeCursor(document: vscode.TextDocument, position: vscode.Position): string {
        const range = new vscode.Range(new vscode.Position(0, 0), position);
        return document.getText(range);
    }
    
    /**
     * Get the text after the cursor position for fill-in-the-middle completion
     * @param document The text document
     * @param position The cursor position
     * @returns Text after cursor
     */
    public getTextAfterCursor(document: vscode.TextDocument, position: vscode.Position): string {
        const endPosition = new vscode.Position(document.lineCount - 1, document.lineAt(document.lineCount - 1).text.length);
        const range = new vscode.Range(position, endPosition);
        return document.getText(range);
    }
    
    private getPrecedingLines(document: vscode.TextDocument, position: vscode.Position, count: number): string[] {
        const lines: string[] = [];
        const startLine = Math.max(0, position.line - count);
        
        for (let i = startLine; i < position.line; i++) {
            lines.push(document.lineAt(i).text);
        }
        
        // Add partial current line up to cursor
        const currentLineText = document.lineAt(position.line).text;
        const partialLine = currentLineText.substring(0, position.character);
        if (partialLine.trim().length > 0) {
            lines.push(partialLine);
        }
        
        return lines;
    }
    
    private getFollowingLines(document: vscode.TextDocument, position: vscode.Position, count: number): string[] {
        const lines: string[] = [];
        const endLine = Math.min(document.lineCount - 1, position.line + count);
        
        // Add remaining part of current line
        const currentLineText = document.lineAt(position.line).text;
        const remainingLine = currentLineText.substring(position.character);
        if (remainingLine.trim().length > 0) {
            lines.push(remainingLine);
        }
        
        for (let i = position.line + 1; i <= endLine; i++) {
            lines.push(document.lineAt(i).text);
        }
        
        return lines;
    }
    
    private extractImports(text: string, language: string): string[] {
        const imports: string[] = [];
        const lines = text.split('\n');
        
        for (const line of lines) {
            const trimmedLine = line.trim();
            
            switch (language) {
                case 'python':
                    if (trimmedLine.startsWith('import ') || trimmedLine.startsWith('from ')) {
                        imports.push(trimmedLine);
                    }
                    break;
                case 'typescript':
                case 'javascript':
                    if (trimmedLine.startsWith('import ') || trimmedLine.includes('require(')) {
                        imports.push(trimmedLine);
                    }
                    break;
                case 'java':
                    if (trimmedLine.startsWith('import ')) {
                        imports.push(trimmedLine);
                    }
                    break;
                case 'csharp':
                    if (trimmedLine.startsWith('using ')) {
                        imports.push(trimmedLine);
                    }
                    break;
            }
        }
        
        return imports.slice(0, 10); // Limit to 10 imports
    }
    
    private extractFunctions(text: string, language: string): string[] {
        const functions: string[] = [];
        const lines = text.split('\n');
        
        let currentFunction = '';
        let braceCount = 0;
        let inFunction = false;
        
        for (const line of lines) {
            const trimmedLine = line.trim();
            
            // Detect function start based on language
            if (this.isFunctionDeclaration(trimmedLine, language)) {
                inFunction = true;
                currentFunction = trimmedLine;
                braceCount = 0;
            }
            
            if (inFunction) {
                // Count braces to determine function end
                braceCount += (line.match(/\{/g) || []).length;
                braceCount -= (line.match(/\}/g) || []).length;
                
                if (braceCount === 0 && currentFunction) {
                    functions.push(currentFunction);
                    inFunction = false;
                    currentFunction = '';
                }
            }
        }
        
        return functions.slice(0, 5); // Limit to 5 functions
    }
    
    private extractClasses(text: string, language: string): string[] {
        const classes: string[] = [];
        const lines = text.split('\n');
        
        for (const line of lines) {
            const trimmedLine = line.trim();
            
            switch (language) {
                case 'python':
                    if (trimmedLine.startsWith('class ') && trimmedLine.includes(':')) {
                        classes.push(trimmedLine);
                    }
                    break;
                case 'typescript':
                case 'javascript':
                    if (trimmedLine.startsWith('class ') || trimmedLine.includes('class ')) {
                        classes.push(trimmedLine);
                    }
                    break;
                case 'java':
                case 'csharp':
                    if (trimmedLine.includes('class ')) {
                        classes.push(trimmedLine);
                    }
                    break;
            }
        }
        
        return classes.slice(0, 3); // Limit to 3 classes
    }
    
    private extractVariables(text: string, language: string): string[] {
        const variables: string[] = [];
        const lines = text.split('\n');
        
        for (const line of lines) {
            const trimmedLine = line.trim();
            
            switch (language) {
                case 'python':
                    // Simple variable assignment detection
                    const pythonMatch = trimmedLine.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=/);
                    if (pythonMatch) {
                        variables.push(pythonMatch[1]);
                    }
                    break;
                case 'typescript':
                case 'javascript':
                    // Variable declarations
                    const jsMatch = trimmedLine.match(/^(let|const|var)\s+([a-zA-Z_][a-zA-Z0-9_]*)/);
                    if (jsMatch) {
                        variables.push(jsMatch[2]);
                    }
                    break;
            }
        }
        
        return [...new Set(variables)].slice(0, 10); // Remove duplicates and limit to 10
    }
    
    private isFunctionDeclaration(line: string, language: string): boolean {
        switch (language) {
            case 'python':
                return line.startsWith('def ') && line.includes(':');
            case 'typescript':
            case 'javascript':
                return (line.includes('function ') || 
                        line.match(/^\s*\w+\s*\([^)]*\)\s*[:{]/) !== null ||
                        line.includes('=>'));
            case 'java':
            case 'csharp':
                return line.includes('(') && line.includes(')') && 
                       (line.includes('public') || line.includes('private') || 
                        line.includes('protected') || line.includes('static'));
            default:
                return false;
        }
    }
}