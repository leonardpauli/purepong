import { VMState, MemoryLayout, InputState, DEFAULT_LAYOUT, TOTAL_MEMORY } from './types'

export function createVM(code: string, layout: MemoryLayout = DEFAULT_LAYOUT): VMState {
  const memory = new Uint8Array(TOTAL_MEMORY)

  // Write code to memory for visualization
  for (let i = 0; i < code.length && i < layout.codeSize; i++) {
    memory[layout.codeStart + i] = code.charCodeAt(i)
  }

  return {
    memory,
    dataPointer: layout.dataStart,
    instructionPointer: 0,
    code,
    output: '',
    running: false,
    halted: false,
    stepsExecuted: 0,
  }
}

export function resetVM(vm: VMState, layout: MemoryLayout = DEFAULT_LAYOUT): VMState {
  return createVM(vm.code, layout)
}

// Find matching bracket
function findMatchingBracket(code: string, pos: number, direction: 1 | -1): number {
  let depth = 1
  let i = pos + direction

  while (i >= 0 && i < code.length && depth > 0) {
    if (code[i] === '[') depth += direction
    else if (code[i] === ']') depth -= direction
    i += direction
  }

  return i - direction
}

// Execute a single step
export function step(vm: VMState, layout: MemoryLayout = DEFAULT_LAYOUT): VMState {
  if (vm.halted || vm.instructionPointer >= vm.code.length) {
    return { ...vm, halted: true, running: false }
  }

  const instruction = vm.code[vm.instructionPointer]
  let { memory, dataPointer, instructionPointer, output } = vm

  // Clone memory for immutability
  memory = new Uint8Array(memory)

  switch (instruction) {
    case '>':
      dataPointer++
      if (dataPointer >= layout.dataStart + layout.dataSize) {
        dataPointer = layout.dataStart // Wrap around
      }
      break

    case '<':
      dataPointer--
      if (dataPointer < layout.dataStart) {
        dataPointer = layout.dataStart + layout.dataSize - 1 // Wrap around
      }
      break

    case '+':
      memory[dataPointer] = (memory[dataPointer] + 1) & 0xFF
      break

    case '-':
      memory[dataPointer] = (memory[dataPointer] - 1) & 0xFF
      break

    case '.':
      output += String.fromCharCode(memory[dataPointer])
      break

    case ',':
      // Read from input region (first byte is latest input)
      memory[dataPointer] = memory[layout.inputStart]
      break

    case '[':
      if (memory[dataPointer] === 0) {
        instructionPointer = findMatchingBracket(vm.code, instructionPointer, 1)
      }
      break

    case ']':
      if (memory[dataPointer] !== 0) {
        instructionPointer = findMatchingBracket(vm.code, instructionPointer, -1)
      }
      break
  }

  instructionPointer++

  return {
    ...vm,
    memory,
    dataPointer,
    instructionPointer,
    output,
    stepsExecuted: vm.stepsExecuted + 1,
    halted: instructionPointer >= vm.code.length,
  }
}

// Execute multiple steps
export function run(vm: VMState, maxSteps: number = 10000, layout: MemoryLayout = DEFAULT_LAYOUT): VMState {
  let current = vm
  let steps = 0

  while (!current.halted && steps < maxSteps) {
    current = step(current, layout)
    steps++
  }

  return current
}

// Update input region from InputState
export function updateInput(vm: VMState, input: InputState, layout: MemoryLayout = DEFAULT_LAYOUT): VMState {
  const memory = new Uint8Array(vm.memory)

  // Normalize mouse position to 0-255 range
  const mouseXByte = Math.floor(Math.min(255, Math.max(0, input.mouseX * 255)))
  const mouseYByte = Math.floor(Math.min(255, Math.max(0, input.mouseY * 255)))

  memory[layout.inputStart] = mouseXByte
  memory[layout.inputStart + 1] = mouseYByte
  memory[layout.inputStart + 2] = input.mouseDown ? 1 : 0

  // Store some key states (WASD, space, etc.)
  memory[layout.inputStart + 3] = input.keys.has('w') || input.keys.has('ArrowUp') ? 1 : 0
  memory[layout.inputStart + 4] = input.keys.has('a') || input.keys.has('ArrowLeft') ? 1 : 0
  memory[layout.inputStart + 5] = input.keys.has('s') || input.keys.has('ArrowDown') ? 1 : 0
  memory[layout.inputStart + 6] = input.keys.has('d') || input.keys.has('ArrowRight') ? 1 : 0
  memory[layout.inputStart + 7] = input.keys.has(' ') ? 1 : 0

  return { ...vm, memory }
}

// Write to screen memory (for testing)
export function setScreenPixel(
  vm: VMState,
  x: number,
  y: number,
  h: number,
  s: number,
  l: number,
  layout: MemoryLayout = DEFAULT_LAYOUT
): VMState {
  if (x < 0 || x >= layout.screenWidth || y < 0 || y >= layout.screenHeight) {
    return vm
  }

  const memory = new Uint8Array(vm.memory)
  const offset = layout.screenStart + (y * layout.screenWidth + x) * 3

  memory[offset] = h & 0xFF     // Hue (0-255 maps to 0-360)
  memory[offset + 1] = s & 0xFF // Saturation (0-255 maps to 0-100%)
  memory[offset + 2] = l & 0xFF // Lightness (0-255 maps to 0-100%)

  return { ...vm, memory }
}
