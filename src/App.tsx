import { useState, useEffect, useCallback, useRef } from 'react'
import Editor, { SAMPLE_PROGRAMS } from './components/Editor'
import Visualizer from './components/Visualizer'
import { VMState, InputState, DEFAULT_LAYOUT } from './brainfuck/types'
import { createVM, step, run, updateInput, resetVM } from './brainfuck/interpreter'

interface SelectionRange {
  start: number
  end: number
}

const INITIAL_CODE = `[ PurePong - Brainfuck Simulator ]
[ Move cursor over the visualization area ]
[ Mouse position is mapped to input memory ]

[ Simple test: increment and show values ]
++++++++[>++++++++++<-]>.
`

export default function App() {
  const [code, setCode] = useState(INITIAL_CODE)
  const [vm, setVm] = useState<VMState>(() => createVM(code))
  const [input, setInput] = useState<InputState>({
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    keys: new Set(),
  })
  const [speed, setSpeed] = useState(100) // Steps per frame
  const [isRunning, setIsRunning] = useState(false)
  const [editorSelections, setEditorSelections] = useState<SelectionRange[]>([])
  const animationRef = useRef<number | undefined>(undefined)
  const containerRef = useRef<HTMLDivElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)

  // Handle code changes
  const handleCodeChange = useCallback((newCode: string) => {
    setCode(newCode)
    setVm(createVM(newCode))
    setIsRunning(false)
  }, [])

  // Load sample program
  const loadSample = useCallback((name: keyof typeof SAMPLE_PROGRAMS) => {
    handleCodeChange(SAMPLE_PROGRAMS[name])
  }, [handleCodeChange])

  // Step execution
  const handleStep = useCallback(() => {
    setVm(prev => step(prev))
  }, [])

  // Run/pause toggle
  const handleRunPause = useCallback(() => {
    setIsRunning(prev => !prev)
  }, [])

  // Reset VM
  const handleReset = useCallback(() => {
    setIsRunning(false)
    setVm(prev => resetVM(prev))
  }, [])

  // Animation loop
  useEffect(() => {
    if (!isRunning) {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
      return
    }

    const animate = () => {
      setVm(prev => {
        // Update input first
        let current = updateInput(prev, input)
        // Then run steps
        current = run(current, speed)

        if (current.halted) {
          setIsRunning(false)
        }
        return current
      })

      animationRef.current = requestAnimationFrame(animate)
    }

    animationRef.current = requestAnimationFrame(animate)

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current)
      }
    }
  }, [isRunning, speed, input])

  // Mouse tracking - relative to screen region with 0,0 at top-left
  // Screen is 64x64 pixels, so we map mouse position to those coordinates
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      // If we have a screen ref, use it for coordinate mapping
      if (screenRef.current) {
        const rect = screenRef.current.getBoundingClientRect()
        // Map mouse position relative to screen region
        // 0,0 is top-left of screen, coordinates range 0-63 for each pixel
        const relX = (e.clientX - rect.left) / rect.width
        const relY = (e.clientY - rect.top) / rect.height
        // Clamp to 0-1 range (allows negative/over values to be clamped)
        setInput(prev => ({
          ...prev,
          mouseX: Math.max(0, Math.min(1, relX)),
          mouseY: Math.max(0, Math.min(1, relY)),
        }))
      } else if (containerRef.current) {
        // Fallback to container-based tracking
        const rect = containerRef.current.getBoundingClientRect()
        setInput(prev => ({
          ...prev,
          mouseX: (e.clientX - rect.left) / rect.width,
          mouseY: (e.clientY - rect.top) / rect.height,
        }))
      }
    }

    const handleMouseDown = () => {
      setInput(prev => ({ ...prev, mouseDown: true }))
    }

    const handleMouseUp = () => {
      setInput(prev => ({ ...prev, mouseDown: false }))
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      setInput(prev => ({
        ...prev,
        keys: new Set([...prev.keys, e.key]),
      }))
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      setInput(prev => {
        const keys = new Set(prev.keys)
        keys.delete(e.key)
        return { ...prev, keys }
      })
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('mouseup', handleMouseUp)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('mouseup', handleMouseUp)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [])

  // Update input in VM even when not running
  useEffect(() => {
    if (!isRunning) {
      setVm(prev => updateInput(prev, input))
    }
  }, [input, isRunning])

  return (
    <div ref={containerRef} style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      background: '#1a1a2e',
      color: '#eee',
    }}>
      {/* Toolbar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '8px 16px',
        background: '#0f0f23',
        borderBottom: '1px solid #333',
      }}>
        <h1 style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>
          PurePong
        </h1>
        <span style={{ color: '#666', fontSize: '12px' }}>Brainfuck Simulator</span>

        <div style={{ flex: 1 }} />

        {/* Sample programs */}
        <select
          onChange={(e) => loadSample(e.target.value as keyof typeof SAMPLE_PROGRAMS)}
          style={{
            padding: '4px 8px',
            background: '#16213e',
            color: '#eee',
            border: '1px solid #333',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
          defaultValue=""
        >
          <option value="" disabled>Load Sample...</option>
          <option value="helloWorld">Hello World</option>
          <option value="simpleCounter">Simple Counter</option>
          <option value="drawTest">Draw Test</option>
        </select>

        {/* Speed control */}
        <label style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          Speed:
          <input
            type="range"
            min="1"
            max="10000"
            value={speed}
            onChange={(e) => setSpeed(parseInt(e.target.value))}
            style={{ width: '100px' }}
          />
          <span style={{ width: '50px' }}>{speed}/f</span>
        </label>

        {/* Controls */}
        <button
          onClick={handleStep}
          disabled={isRunning || vm.halted}
          style={{
            padding: '4px 12px',
            background: '#16213e',
            color: '#eee',
            border: '1px solid #333',
            borderRadius: '4px',
            cursor: 'pointer',
            opacity: (isRunning || vm.halted) ? 0.5 : 1,
          }}
        >
          Step
        </button>
        <button
          onClick={handleRunPause}
          disabled={vm.halted}
          style={{
            padding: '4px 12px',
            background: isRunning ? '#c0392b' : '#27ae60',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            opacity: vm.halted ? 0.5 : 1,
          }}
        >
          {isRunning ? 'Pause' : 'Run'}
        </button>
        <button
          onClick={handleReset}
          style={{
            padding: '4px 12px',
            background: '#16213e',
            color: '#eee',
            border: '1px solid #333',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          Reset
        </button>
      </div>

      {/* Main content - split screen */}
      <div style={{
        display: 'flex',
        flex: 1,
        overflow: 'hidden',
      }}>
        {/* Left panel - Editor */}
        <div style={{
          width: '40%',
          borderRight: '2px solid #333',
          display: 'flex',
          flexDirection: 'column',
        }}>
          <Editor
            code={code}
            onChange={handleCodeChange}
            instructionPointer={vm.instructionPointer}
            running={isRunning}
            onSelectionChange={setEditorSelections}
            moveCursorOnStep={true}
          />
        </div>

        {/* Right panel - Visualizer */}
        <div
          ref={screenRef}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Visualizer vm={vm} layout={DEFAULT_LAYOUT} editorSelections={editorSelections} />
        </div>
      </div>

      {/* Status bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '20px',
        padding: '4px 16px',
        background: '#0f0f23',
        borderTop: '1px solid #333',
        fontSize: '11px',
        color: '#666',
      }}>
        <span>Output: {vm.output.slice(-50) || '(none)'}</span>
        <span>Status: {vm.halted ? 'Halted' : isRunning ? 'Running' : 'Paused'}</span>
        <span>
          Mouse: ({Math.floor(input.mouseX * 63)}, {Math.floor(input.mouseY * 63)}) px
          / ({Math.floor(input.mouseX * 255)}, {Math.floor(input.mouseY * 255)}) raw
          {input.mouseDown ? ' [DOWN]' : ''}
        </span>
        <span>Keys: [{[...input.keys].join(', ')}]</span>
      </div>
    </div>
  )
}
