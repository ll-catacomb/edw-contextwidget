# Context Engineering Tutorial

An interactive Next.js application that teaches users about context engineering through hands-on sonnet generation.

## Overview

This tutorial demonstrates the principles of context engineering by allowing users to manage a limited token budget (2048 tokens) to generate Shakespearean sonnets. Users must strategically select context chunks while staying within their token limits.

## Features

- **Drag-and-drop interface** for selecting context chunks
- **Token budget management** with real-time feedback
- **Context window visualization** showing used vs available tokens
- **Multiple context types**: Sonnets, biography, and writing guides
- **Educational explanation** of context engineering principles

## Context Structure

- **Total window**: 2048 tokens
- **Reserved for response**: 400 tokens
- **User request**: 50 tokens
- **Available for context**: 1598 tokens

### Available Context Chunks

1. **Sonnet Examples** (200 tokens each)
   - Sonnet 18 ("Shall I compare thee to a summer's day?")
   - Sonnet 116 ("Let me not to the marriage of true minds")
   - Sonnet 130 ("My mistress' eyes are nothing like the sun")

2. **Shakespeare Biography** (800 tokens)
   - Comprehensive biography covering life and works

3. **Sonnet Writing Guide** (800 tokens)
   - Detailed guide on Shakespearean sonnet structure and techniques

## Getting Started

### Prerequisites

- Node.js (version 18 or higher)
- npm or yarn

### Installation

1. Clone or navigate to the project directory
2. Install dependencies:
   ```bash
   npm install
   ```

### Running the Application

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## How to Use

1. **Read the introduction** to understand context engineering
2. **Drag context chunks** from the left panel to the context window on the right
3. **Monitor your token budget** - you can't exceed 1598 tokens
4. **Remove chunks** by clicking the "Remove" button if needed
5. **Click "Generate Sonnet"** when satisfied with your context selection
6. **Experiment** with different combinations to see how context affects output

## Educational Goals

This tutorial helps users understand:

- **Token limitations** in AI language models
- **Strategic context selection** for optimal results
- **Trade-offs** between different types of contextual information
- **Impact of context** on AI-generated output quality

## Technical Stack

- **Next.js 14** with App Router
- **TypeScript** for type safety
- **Tailwind CSS** for styling
- **EB Garamond** font for authentic typography

## Future Enhancements

- Integration with real AI API (OpenAI, Claude, etc.)
- More sophisticated token counting
- Additional context types and themes
- Performance metrics and analysis
- Save/load context configurations

## License

MIT License
