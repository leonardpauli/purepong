import { useRef, useEffect } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrthographicCamera } from '@react-three/drei'
import * as THREE from 'three'
import { VMState, MemoryLayout, DEFAULT_LAYOUT, INSTRUCTION_HUES } from '../brainfuck/types'

interface SelectionRange {
  start: number
  end: number
}

interface VisualizerProps {
  vm: VMState
  layout: MemoryLayout
  editorSelections?: SelectionRange[]
}

// Convert HSL to RGB
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = h / 360
  s = s / 100
  l = l / 100

  if (s === 0) {
    return [l, l, l]
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q

  return [
    hue2rgb(p, q, h + 1 / 3),
    hue2rgb(p, q, h),
    hue2rgb(p, q, h - 1 / 3),
  ]
}

// Check if index is within any selection range
function isInSelection(index: number, selections?: SelectionRange[]): boolean {
  if (!selections || selections.length === 0) return false
  return selections.some(sel => index >= sel.start && index < sel.end)
}

// Code visualization region
function CodeRegion({ vm, layout, editorSelections }: { vm: VMState; layout: MemoryLayout; editorSelections?: SelectionRange[] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const colorArray = useRef<Float32Array | null>(null)
  const cols = 64
  const rows = Math.ceil(layout.codeSize / cols)
  const count = cols * rows
  const cellSize = 0.15

  // Initialize instance matrices
  useEffect(() => {
    if (!meshRef.current) return

    const mesh = meshRef.current
    const matrix = new THREE.Matrix4()

    for (let i = 0; i < count; i++) {
      const x = (i % cols) * cellSize - (cols * cellSize) / 2
      const y = -Math.floor(i / cols) * cellSize + (rows * cellSize) / 2
      matrix.setPosition(x, y, 0)
      mesh.setMatrixAt(i, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [count, cols, rows, cellSize])

  // Update colors based on code
  useFrame(() => {
    if (!meshRef.current) return

    const mesh = meshRef.current

    if (!colorArray.current) {
      colorArray.current = new Float32Array(count * 3)
      mesh.instanceColor = new THREE.InstancedBufferAttribute(colorArray.current, 3)
    }

    const colors = colorArray.current

    for (let i = 0; i < count; i++) {
      const char = vm.code[i] || ''
      const isCurrentInstruction = i === vm.instructionPointer
      const isSelected = isInSelection(i, editorSelections)

      let r = 0.1, g = 0.1, b = 0.1

      if (char && INSTRUCTION_HUES[char] !== undefined) {
        const hue = INSTRUCTION_HUES[char]
        let saturation = isCurrentInstruction ? 100 : 70
        let lightness = isCurrentInstruction ? 70 : 40

        // Highlight selected characters with cyan tint
        if (isSelected && !isCurrentInstruction) {
          saturation = 90
          lightness = 60
        }

        ;[r, g, b] = hslToRgb(hue, saturation, lightness)

        // Add selection indicator (cyan border effect via brightness boost)
        if (isSelected) {
          r = Math.min(1, r + 0.2)
          g = Math.min(1, g + 0.3)
          b = Math.min(1, b + 0.4)
        }
      } else if (char && char.trim()) {
        // Comment character - dim gray, or highlighted if selected
        if (isSelected) {
          r = 0.3
          g = 0.5
          b = 0.6
        } else {
          r = g = b = 0.2
        }
      } else if (isSelected) {
        // Empty/whitespace but selected
        r = 0.2
        g = 0.3
        b = 0.4
      }

      colors[i * 3] = r
      colors[i * 3 + 1] = g
      colors[i * 3 + 2] = b
    }

    mesh.instanceColor!.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} position={[-12, 5, 0]}>
      <planeGeometry args={[cellSize * 0.9, cellSize * 0.9]} />
      <meshBasicMaterial />
    </instancedMesh>
  )
}

// Data tape visualization
function DataTapeRegion({ vm, layout }: { vm: VMState; layout: MemoryLayout }) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const colorArray = useRef<Float32Array | null>(null)
  const cols = 128
  const visibleRows = 64 // Only show first 64 rows for performance
  const count = cols * visibleRows
  const cellSize = 0.1

  useEffect(() => {
    if (!meshRef.current) return

    const mesh = meshRef.current
    const matrix = new THREE.Matrix4()

    for (let i = 0; i < count; i++) {
      const x = (i % cols) * cellSize - (cols * cellSize) / 2
      const y = -Math.floor(i / cols) * cellSize + (visibleRows * cellSize) / 2
      matrix.setPosition(x, y, 0)
      mesh.setMatrixAt(i, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [count, cols, visibleRows, cellSize])

  useFrame(() => {
    if (!meshRef.current) return

    const mesh = meshRef.current

    if (!colorArray.current) {
      colorArray.current = new Float32Array(count * 3)
      mesh.instanceColor = new THREE.InstancedBufferAttribute(colorArray.current, 3)
    }

    const colors = colorArray.current
    const pointerOffset = vm.dataPointer - layout.dataStart

    for (let i = 0; i < count; i++) {
      const memIndex = layout.dataStart + i
      const value = vm.memory[memIndex] / 255
      const isPointer = i === pointerOffset

      if (isPointer) {
        // Highlight pointer position in red
        colors[i * 3] = 1
        colors[i * 3 + 1] = 0.2
        colors[i * 3 + 2] = 0.2
      } else {
        // Grayscale based on value
        colors[i * 3] = value
        colors[i * 3 + 1] = value
        colors[i * 3 + 2] = value
      }
    }

    mesh.instanceColor!.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} position={[0, -5, 0]}>
      <planeGeometry args={[cellSize * 0.95, cellSize * 0.95]} />
      <meshBasicMaterial />
    </instancedMesh>
  )
}

// Screen region (HSL pixels)
function ScreenRegion({ vm, layout }: { vm: VMState; layout: MemoryLayout }) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const colorArray = useRef<Float32Array | null>(null)
  const count = layout.screenWidth * layout.screenHeight
  const cellSize = 0.2

  useEffect(() => {
    if (!meshRef.current) return

    const mesh = meshRef.current
    const matrix = new THREE.Matrix4()

    for (let i = 0; i < count; i++) {
      const x = (i % layout.screenWidth) * cellSize - (layout.screenWidth * cellSize) / 2
      const y = -Math.floor(i / layout.screenWidth) * cellSize + (layout.screenHeight * cellSize) / 2
      matrix.setPosition(x, y, 0)
      mesh.setMatrixAt(i, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [count, layout.screenWidth, layout.screenHeight, cellSize])

  useFrame(() => {
    if (!meshRef.current) return

    const mesh = meshRef.current

    if (!colorArray.current) {
      colorArray.current = new Float32Array(count * 3)
      mesh.instanceColor = new THREE.InstancedBufferAttribute(colorArray.current, 3)
    }

    const colors = colorArray.current

    for (let i = 0; i < count; i++) {
      const offset = layout.screenStart + i * 3
      const h = (vm.memory[offset] / 255) * 360
      const s = (vm.memory[offset + 1] / 255) * 100
      const l = (vm.memory[offset + 2] / 255) * 100

      const [r, g, b] = hslToRgb(h, s, l)
      colors[i * 3] = r
      colors[i * 3 + 1] = g
      colors[i * 3 + 2] = b
    }

    mesh.instanceColor!.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} position={[10, 2, 0]}>
      <planeGeometry args={[cellSize * 0.95, cellSize * 0.95]} />
      <meshBasicMaterial />
    </instancedMesh>
  )
}

// Input region visualization
function InputRegion({ vm, layout }: { vm: VMState; layout: MemoryLayout }) {
  const meshRef = useRef<THREE.InstancedMesh>(null)
  const colorArray = useRef<Float32Array | null>(null)
  const count = layout.inputSize
  const cellSize = 0.4

  useEffect(() => {
    if (!meshRef.current) return

    const mesh = meshRef.current
    const matrix = new THREE.Matrix4()

    for (let i = 0; i < count; i++) {
      const x = i * cellSize - (count * cellSize) / 2
      matrix.setPosition(x, 0, 0)
      mesh.setMatrixAt(i, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [count, cellSize])

  useFrame(() => {
    if (!meshRef.current) return

    const mesh = meshRef.current

    if (!colorArray.current) {
      colorArray.current = new Float32Array(count * 3)
      mesh.instanceColor = new THREE.InstancedBufferAttribute(colorArray.current, 3)
    }

    const colors = colorArray.current

    for (let i = 0; i < count; i++) {
      const value = vm.memory[layout.inputStart + i] / 255

      // Color code different inputs
      if (i === 0) { // Mouse X - red channel
        colors[i * 3] = value
        colors[i * 3 + 1] = 0
        colors[i * 3 + 2] = 0
      } else if (i === 1) { // Mouse Y - green channel
        colors[i * 3] = 0
        colors[i * 3 + 1] = value
        colors[i * 3 + 2] = 0
      } else if (i === 2) { // Mouse button - blue channel
        colors[i * 3] = 0
        colors[i * 3 + 1] = 0
        colors[i * 3 + 2] = value
      } else { // Keys - cyan
        colors[i * 3] = 0
        colors[i * 3 + 1] = value
        colors[i * 3 + 2] = value
      }
    }

    mesh.instanceColor!.needsUpdate = true
  })

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} position={[10, -5, 0]}>
      <planeGeometry args={[cellSize * 0.9, cellSize * 0.9]} />
      <meshBasicMaterial />
    </instancedMesh>
  )
}

// Labels for regions
function Labels() {
  return (
    <>
      {/* These would be text sprites, but for simplicity we'll skip them */}
    </>
  )
}

function Scene({ vm, layout, editorSelections }: VisualizerProps) {
  return (
    <>
      <OrthographicCamera makeDefault position={[0, 0, 10]} zoom={30} />
      <color attach="background" args={['#0a0a15']} />
      <CodeRegion vm={vm} layout={layout} editorSelections={editorSelections} />
      <DataTapeRegion vm={vm} layout={layout} />
      <ScreenRegion vm={vm} layout={layout} />
      <InputRegion vm={vm} layout={layout} />
      <Labels />
    </>
  )
}

export default function Visualizer({ vm, layout = DEFAULT_LAYOUT, editorSelections }: VisualizerProps) {
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{
        padding: '8px 12px',
        background: '#16213e',
        color: '#eee',
        fontSize: '12px',
        borderBottom: '1px solid #333',
        display: 'flex',
        gap: '20px',
      }}>
        <span>Memory Visualizer</span>
        <span style={{ color: '#888' }}>
          IP: {vm.instructionPointer} | DP: {vm.dataPointer - layout.dataStart} |
          Steps: {vm.stepsExecuted} |
          Current: [{vm.memory[vm.dataPointer]}]
        </span>
      </div>
      <div style={{ flex: 1 }}>
        <Canvas>
          <Scene vm={vm} layout={layout} editorSelections={editorSelections} />
        </Canvas>
      </div>
      <div style={{
        padding: '4px 12px',
        background: '#16213e',
        color: '#666',
        fontSize: '10px',
        borderTop: '1px solid #333',
        display: 'flex',
        gap: '20px',
      }}>
        <span style={{ color: '#FF6B6B' }}>Code (top-left)</span>
        <span style={{ color: '#888' }}>Data Tape (bottom)</span>
        <span style={{ color: '#66D9E8' }}>Screen (top-right)</span>
        <span style={{ color: '#74C0FC' }}>Input (bottom-right)</span>
      </div>
    </div>
  )
}
