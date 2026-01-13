import { useRef, useEffect } from 'react'
import MonacoEditor, { OnMount } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'

interface EditorProps {
  code: string
  onChange: (code: string) => void
  instructionPointer: number
  running: boolean
}

// Sample Brainfuck programs
export const SAMPLE_PROGRAMS = {
  helloWorld: `++++++++[>++++[>++>+++>+++>+<<<<-]>+>+>->>+[<]<-]>>.>---.+++++++..+++.>>.<-.<.+++.------.--------.>>+.>++.`,

  drawTest: `
[ Drawing test - fills screen with gradient ]
>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
[ Move to screen memory region - need to move past data tape ]
[ Screen starts at 34096, data at 4096, so we need 30000 moves ]
[ This is a simplified test that just increments some values ]
++++++++++[>++++++++++<-]>[>+>+>+++<<<-]
`,

  simpleCounter: `
[ Simple counter - just counts up ]
++++++++++
[
  >.
  +
  ----------
]
`,
}

export default function Editor({ code, onChange, instructionPointer, running }: EditorProps) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const decorationsRef = useRef<editor.IEditorDecorationsCollection | null>(null)

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor

    // Register Brainfuck language
    monaco.languages.register({ id: 'brainfuck' })

    monaco.languages.setMonarchTokensProvider('brainfuck', {
      tokenizer: {
        root: [
          [/>/, 'bf-right'],
          [/</, 'bf-left'],
          [/\+/, 'bf-inc'],
          [/-/, 'bf-dec'],
          [/\./, 'bf-out'],
          [/,/, 'bf-in'],
          [/\[/, 'bf-loop-start'],
          [/\]/, 'bf-loop-end'],
          [/[^\[\]><\+\-\.,]+/, 'comment'],
        ],
      },
    })

    monaco.editor.defineTheme('brainfuck-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'bf-right', foreground: 'FF6B6B' },     // Red
        { token: 'bf-left', foreground: 'FFA94D' },      // Orange
        { token: 'bf-inc', foreground: 'FFE066' },       // Yellow
        { token: 'bf-dec', foreground: 'C0EB75' },       // Yellow-green
        { token: 'bf-out', foreground: '66D9E8' },       // Cyan
        { token: 'bf-in', foreground: '74C0FC' },        // Light blue
        { token: 'bf-loop-start', foreground: 'DA77F2' }, // Purple
        { token: 'bf-loop-end', foreground: 'F783AC' },  // Magenta
        { token: 'comment', foreground: '666666' },
      ],
      colors: {
        'editor.background': '#1a1a2e',
      },
    })

    monaco.editor.setTheme('brainfuck-dark')
  }

  // Highlight current instruction
  useEffect(() => {
    if (!editorRef.current || instructionPointer < 0) return

    const editor = editorRef.current
    const model = editor.getModel()
    if (!model) return

    // Find position in text (accounting for non-instruction characters)
    let charIndex = 0
    let instrCount = 0
    const text = model.getValue()

    while (charIndex < text.length && instrCount < instructionPointer) {
      if ('><+-.,[]'.includes(text[charIndex])) {
        instrCount++
      }
      charIndex++
    }

    // Skip non-instructions to find the actual instruction
    while (charIndex < text.length && !'><+-.,[]'.includes(text[charIndex])) {
      charIndex++
    }

    if (charIndex < text.length) {
      const pos = model.getPositionAt(charIndex)

      // Clear old decorations and add new
      if (decorationsRef.current) {
        decorationsRef.current.clear()
      }

      decorationsRef.current = editor.createDecorationsCollection([
        {
          range: {
            startLineNumber: pos.lineNumber,
            startColumn: pos.column,
            endLineNumber: pos.lineNumber,
            endColumn: pos.column + 1,
          },
          options: {
            className: 'current-instruction',
            inlineClassName: 'current-instruction-inline',
          },
        },
      ])

      // Scroll to position if running
      if (running) {
        editor.revealPositionInCenter(pos)
      }
    }
  }, [instructionPointer, running])

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{
        padding: '8px 12px',
        background: '#16213e',
        color: '#eee',
        fontSize: '12px',
        borderBottom: '1px solid #333',
      }}>
        Brainfuck Editor
      </div>
      <div style={{ flex: 1 }}>
        <MonacoEditor
          height="100%"
          language="brainfuck"
          value={code}
          onChange={(value) => onChange(value || '')}
          onMount={handleMount}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            lineNumbers: 'on',
            scrollBeyondLastLine: false,
            wordWrap: 'on',
            automaticLayout: true,
          }}
        />
      </div>
      <style>{`
        .current-instruction-inline {
          background-color: rgba(255, 255, 0, 0.3) !important;
          border: 1px solid #ff0 !important;
        }
      `}</style>
    </div>
  )
}
