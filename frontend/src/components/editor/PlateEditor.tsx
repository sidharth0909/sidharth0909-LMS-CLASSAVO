'use client'

import React, { useMemo } from 'react'
import {
  Plate,
  PlateContent,
  PlateElement,
  ParagraphPlugin,
  useEditorRef,
  useEditorSelector,
  usePlateEditor,
  type PlateElementProps,
} from '@udecode/plate/react'
import type { Value } from '@udecode/plate'
import {
  BoldPlugin,
  ItalicPlugin,
  UnderlinePlugin,
} from '@udecode/plate-basic-marks/react'
import { HeadingPlugin } from '@udecode/plate-heading/react'
import { LinkPlugin } from '@udecode/plate-link/react'
import {
  BulletedListPlugin,
  ListPlugin,
  NumberedListPlugin,
} from '@udecode/plate-list/react'
import { deepSanitize } from '@/lib/plate/deepSanitize'

export { deepSanitize }

export interface PlateEditorProps {
  value?: unknown
  onChange?: (value: Value) => void
  readOnly?: boolean
  placeholder?: string
  /** Changing this remounts the editor with a new sanitized initial value */
  documentKey?: string
}

function createElementComponent(
  as: keyof HTMLElementTagNameMap,
  className: string
) {
  return function EditorElement(props: PlateElementProps) {
    return <PlateElement {...props} as={as} className={className} />
  }
}

function LinkElement({ element, children, ...props }: PlateElementProps) {
  const link = element as { url?: string; target?: string }

  return (
    <PlateElement
      {...props}
      element={element}
      as="a"
      className="font-medium text-indigo-600 underline"
      attributes={{
        ...props.attributes,
        href: link.url,
        target: link.target,
        rel: link.target === '_blank' ? 'noopener noreferrer' : undefined,
      }}
    >
      {children}
    </PlateElement>
  )
}

const editorComponents = {
  p: createElementComponent('p', 'mb-2 leading-7 text-gray-900'),
  h1: createElementComponent('h1', 'mb-3 mt-4 text-3xl font-bold text-gray-900'),
  h2: createElementComponent('h2', 'mb-2 mt-3 text-2xl font-semibold text-gray-900'),
  h3: createElementComponent('h3', 'mb-2 mt-2 text-xl font-semibold text-gray-900'),
  ul: createElementComponent('ul', 'mb-2 list-disc pl-6 text-gray-900'),
  ol: createElementComponent('ol', 'mb-2 list-decimal pl-6 text-gray-900'),
  li: createElementComponent('li', 'mb-1'),
  lic: createElementComponent('div', 'mb-1'),
  a: LinkElement,
}

const editorPlugins = [
  ParagraphPlugin,
  BoldPlugin.configure({
    node: { leafProps: { className: 'font-bold' } },
  }),
  ItalicPlugin.configure({
    node: { leafProps: { className: 'italic' } },
  }),
  UnderlinePlugin.configure({
    node: { leafProps: { className: 'underline' } },
  }),
  HeadingPlugin.configure({ options: { levels: [1, 2, 3] } }),
  LinkPlugin,
  ListPlugin,
]

function toolbarButtonClass(isActive: boolean) {
  return `rounded border px-2 py-1 text-sm font-medium ${
    isActive
      ? 'border-gray-800 bg-gray-800 text-white'
      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-100'
  }`
}

function MarkToolbarButton({
  mark,
  children,
}: {
  mark: string
  children: React.ReactNode
}) {
  const editor = useEditorRef()

  const isActive = useEditorSelector(
    (ed) => {
      const marks = ed.api.marks()
      return marks ? !!(marks as Record<string, boolean>)[mark] : false
    },
    [mark]
  )

  return (
    <button
      type="button"
      className={toolbarButtonClass(isActive)}
      onMouseDown={(event) => {
        event.preventDefault()
        editor.tf.toggleMark(mark)
      }}
    >
      {children}
    </button>
  )
}

function BlockToolbarButton({
  blockType,
  children,
}: {
  blockType: string
  children: React.ReactNode
}) {
  const editor = useEditorRef()

  const isActive = useEditorSelector(
    (ed) =>
      !!ed.selection && ed.api.some({ match: { type: blockType } }),
    [blockType]
  )

  return (
    <button
      type="button"
      className={toolbarButtonClass(isActive)}
      onMouseDown={(event) => {
        event.preventDefault()
        editor.tf.toggleBlock(blockType)
      }}
    >
      {children}
    </button>
  )
}

function ListToolbarButton({
  listType,
  label,
}: {
  listType: string
  label: React.ReactNode
}) {
  const editor = useEditorRef()

  const isActive = useEditorSelector(
    (ed) =>
      !!ed.selection &&
      ed.api.some({ match: { type: ed.getType({ key: listType }) } }),
    [listType]
  )

  return (
    <button
      type="button"
      className={toolbarButtonClass(isActive)}
      onMouseDown={(event) => {
        event.preventDefault()
        editor.getTransforms(ListPlugin).toggle.list({ type: listType })
      }}
    >
      {label}
    </button>
  )
}

function EditorToolbar() {
  return (
    <div className="flex flex-wrap gap-1 border-b bg-gray-50 p-2">
      <MarkToolbarButton mark={BoldPlugin.key}>
        <span className="font-bold">B</span>
      </MarkToolbarButton>
      <MarkToolbarButton mark={ItalicPlugin.key}>
        <span className="italic">I</span>
      </MarkToolbarButton>
      <MarkToolbarButton mark={UnderlinePlugin.key}>
        <span className="underline">U</span>
      </MarkToolbarButton>

      <span className="mx-1 w-px self-stretch bg-gray-300" />

      <BlockToolbarButton blockType="h1">H1</BlockToolbarButton>
      <BlockToolbarButton blockType="h2">H2</BlockToolbarButton>

      <span className="mx-1 w-px self-stretch bg-gray-300" />

      <ListToolbarButton listType={BulletedListPlugin.key} label="• List" />
      <ListToolbarButton listType={NumberedListPlugin.key} label="1. List" />
    </div>
  )
}

export default function PlateEditor({
  value,
  onChange,
  readOnly = false,
  placeholder = 'Start writing...',
  documentKey = 'default',
}: PlateEditorProps) {
  const safeInitialValue = useMemo(
    () => deepSanitize(value ?? []) as Value,
    // Only once per mount — use key={documentKey} on this component when chapter changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  const editor = usePlateEditor(
    {
      plugins: editorPlugins,
      value: safeInitialValue,
      components: editorComponents,
    },
    [documentKey]
  )

  return (
    <div className="overflow-hidden rounded-lg border">
      <Plate
        editor={editor}
        readOnly={readOnly}
        onValueChange={({ editor: plateEditor }) => {
          onChange?.(deepSanitize(plateEditor.children) as Value)
        }}
      >
        {!readOnly && <EditorToolbar />}

        <PlateContent
          readOnly={readOnly}
          placeholder={placeholder}
          className="min-h-[400px] p-4 outline-none"
        />
      </Plate>
    </div>
  )
}
