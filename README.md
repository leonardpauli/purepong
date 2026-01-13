# PurePong

A Brainfuck simulator with visual memory visualization using Three.js and Monaco editor.

## Features

- **Split-screen interface**: Monaco editor on the left, Three.js visualization on the right
- **Syntax highlighting**: Color-coded Brainfuck instructions
- **Memory visualization**:
  - **Code region**: Hue-mapped instruction visualization
  - **Data tape**: Grayscale byte values with pointer highlighting
  - **Screen region**: 64x64 HSL pixel display (3 bytes per pixel)
  - **Input region**: Real-time cursor position and key states

## Memory Layout

| Region | Start | Size | Description |
|--------|-------|------|-------------|
| Code | 0 | 4KB | Program instructions |
| Data Tape | 4096 | 30KB | Standard BF memory |
| Screen | 34096 | 12KB | 64x64 HSL pixels |
| Input | 46384 | 16B | Mouse/keyboard state |

## Input Mapping

- Bytes 0-1: Mouse X, Y (0-255)
- Byte 2: Mouse button state
- Bytes 3-7: WASD + Space keys

## Getting Started

```bash
npm install
npm run dev
```

## Usage

1. Write or load Brainfuck code in the editor
2. Use "Step" for single instruction execution
3. Use "Run" for continuous execution
4. Adjust speed slider for execution rate
5. Move mouse over visualization to update input memory

## Goals

- Create a drawing program in Brainfuck
- Build Pong game using the visual memory system
