import { useRef, useEffect } from 'react'
import MonacoEditor, { OnMount } from '@monaco-editor/react'
import type { editor } from 'monaco-editor'

interface EditorProps {
  code: string
  onChange: (code: string) => void
  instructionPointer: number
  running: boolean
  onSelectionChange?: (ranges: Array<{ start: number; end: number }>) => void
  moveCursorOnStep?: boolean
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

export default function Editor({
  code,
  onChange,
  instructionPointer,
  running,
  onSelectionChange,
  moveCursorOnStep = true
}: EditorProps) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const monacoRef = useRef<typeof import('monaco-editor') | null>(null)
  const decorationsRef = useRef<editor.IEditorDecorationsCollection | null>(null)
  const lastInstructionPointerRef = useRef<number>(-1)

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor
    monacoRef.current = monaco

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

    // Register completion provider for BF snippets
    monaco.languages.registerCompletionItemProvider('brainfuck', {
      provideCompletionItems: (model: import('monaco-editor').editor.ITextModel, position: import('monaco-editor').Position) => {
        const word = model.getWordUntilPosition(position)
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        }

        const suggestions: import('monaco-editor').languages.CompletionItem[] = [
          {
            label: 'hello',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '++++++++[>++++[>++>+++>+++>+<<<<-]>+>+>->>+[<]<-]>>.>---.+++++++..+++.>>.<-.<.+++.------.--------.>>+.>++.',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Print "Hello World!"',
            range,
          },
          {
            label: 'loop',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[${1:body}]',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Loop while current cell is non-zero',
            range,
          },
          {
            label: 'clear',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[-]',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Set current cell to zero',
            range,
          },
          {
            label: 'move',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[->+<]',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Move current cell value to next cell (destructive)',
            range,
          },
          {
            label: 'copy',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[->+>+<<]>>[-<<+>>]',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Copy current cell to next cell using temp cell',
            range,
          },
          {
            label: 'add',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[->+<]',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Add current cell to next cell',
            range,
          },
          {
            label: 'sub',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[->-<]',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Subtract current cell from next cell',
            range,
          },
          {
            label: 'mul10',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[->++++++++++<]',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Multiply current cell by 10 into next cell',
            range,
          },
          {
            label: 'input',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: ',',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Read input into current cell',
            range,
          },
          {
            label: 'output',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '.',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Output current cell as ASCII character',
            range,
          },
          {
            label: 'dup',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[->+>+<<]',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Duplicate current cell to next two cells',
            range,
          },
          {
            label: 'swap',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[->+<]>[-<+>]<',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Swap current cell with next cell',
            range,
          },
          {
            label: 'if',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[[-]${1:body}]',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Execute body if current cell is non-zero (destructive)',
            range,
          },
          {
            label: 'print',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '>+++++++++[<++++++++>-]<.',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Print newline character',
            range,
          },
          {
            label: 'set',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '[-]${1:++++++++++++}',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Clear cell and set to specific value',
            range,
          },
          {
            label: 'right',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '>>>>>>>>',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Move 8 cells right',
            range,
          },
          {
            label: 'left',
            kind: monaco.languages.CompletionItemKind.Snippet,
            insertText: '<<<<<<<<',
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            documentation: 'Move 8 cells left',
            range,
          },
        ]

        return { suggestions }
      }
    })

    // Selection change listener for reverse sync
    editor.onDidChangeCursorSelection(() => {
      if (!onSelectionChange) return

      const model = editor.getModel()
      if (!model) return

      const ranges: Array<{ start: number; end: number }> = []

      // Get all selections (supports multi-cursor)
      const selections = editor.getSelections()
      if (selections) {
        for (const sel of selections) {
          const startOffset = model.getOffsetAt(sel.getStartPosition())
          const endOffset = model.getOffsetAt(sel.getEndPosition())
          ranges.push({ start: startOffset, end: endOffset })
        }
      }

      onSelectionChange(ranges)
    })
  }

  // Highlight current instruction and optionally move cursor
  useEffect(() => {
    if (!editorRef.current || instructionPointer < 0) return

    const editor = editorRef.current
    const model = editor.getModel()
    if (!model) return

    const text = model.getValue()

    // instructionPointer is character-based, use it directly
    const charIndex = instructionPointer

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

      // Move cursor to current instruction on step (when not running continuously)
      const didStep = !running && lastInstructionPointerRef.current !== instructionPointer
      if (moveCursorOnStep && didStep) {
        editor.setPosition(pos)
        editor.revealPositionInCenter(pos)
      } else if (running) {
        // Just scroll to position when running continuously
        editor.revealPositionInCenter(pos)
      }

      lastInstructionPointerRef.current = instructionPointer
    }
  }, [instructionPointer, running, moveCursorOnStep])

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
