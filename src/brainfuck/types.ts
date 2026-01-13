// Memory layout for the Brainfuck VM
// Total memory is divided into regions:
// - Code region: stores the program (for visualization)
// - Data tape: the main brainfuck memory tape
// - Screen: HSL pixels (3 bytes per pixel)
// - Input: cursor position and other inputs

export interface MemoryLayout {
  codeStart: number
  codeSize: number
  dataStart: number
  dataSize: number
  screenStart: number
  screenWidth: number
  screenHeight: number
  inputStart: number
  inputSize: number
}

export interface VMState {
  memory: Uint8Array
  dataPointer: number
  instructionPointer: number
  code: string
  output: string
  running: boolean
  halted: boolean
  stepsExecuted: number
}

export interface InputState {
  mouseX: number
  mouseY: number
  mouseDown: boolean
  keys: Set<string>
}

// Brainfuck instruction colors (hue values 0-360)
export const INSTRUCTION_HUES: Record<string, number> = {
  '>': 0,    // Red - move right
  '<': 30,   // Orange - move left
  '+': 60,   // Yellow - increment
  '-': 90,   // Yellow-green - decrement
  '.': 180,  // Cyan - output
  ',': 210,  // Light blue - input
  '[': 270,  // Purple - loop start
  ']': 300,  // Magenta - loop end
}

export const DEFAULT_LAYOUT: MemoryLayout = {
  codeStart: 0,
  codeSize: 4096,        // 4KB for code
  dataStart: 4096,
  dataSize: 30000,       // Standard BF tape size
  screenStart: 34096,
  screenWidth: 64,       // 64x64 pixel screen
  screenHeight: 64,
  inputStart: 46384,     // After screen (64*64*3 = 12288 bytes)
  inputSize: 16,         // Mouse X, Y, buttons, etc.
}

export const TOTAL_MEMORY = 65536 // 64KB total
