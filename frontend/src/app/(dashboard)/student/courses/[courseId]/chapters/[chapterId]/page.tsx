'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { isAxiosError } from 'axios'
import { useAuth } from '@/context/AuthContext'
import api from '@/lib/api'
import { Button } from '@/components/ui/button'

interface TextNode {
  text: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
}

interface ContentBlock {
  type: string
  children?: Array<ContentBlock | TextNode>
  url?: string
}

interface Chapter {
  id: number
  title: string
  content: ContentBlock[]
  is_public: boolean
  order: number
}

function isTextNode(node: ContentBlock | TextNode): node is TextNode {
  return typeof (node as TextNode).text === 'string'
}

function renderTextNodes(children: Array<ContentBlock | TextNode> = []): ReactNode {
  return children.map((child, index) => {
    if (isTextNode(child)) {
      let text: ReactNode = child.text

      if (child.bold) text = <strong>{text}</strong>
      if (child.italic) text = <em>{text}</em>
      if (child.underline) text = <u>{text}</u>

      return <span key={index}>{text}</span>
    }

    return renderBlock(child, index)
  })
}

function renderBlock(block: ContentBlock, index: number): ReactNode {
  const children = block.children ?? []

  switch (block.type) {
    case 'p':
    case 'paragraph':
      return <p key={index}>{renderTextNodes(children)}</p>
    case 'h1':
      return <h1 key={index}>{renderTextNodes(children)}</h1>
    case 'h2':
      return <h2 key={index}>{renderTextNodes(children)}</h2>
    case 'h3':
      return <h3 key={index}>{renderTextNodes(children)}</h3>
    case 'ul':
      return (
        <ul key={index} className="list-disc pl-6">
          {children.map((child, childIndex) => renderBlock(child as ContentBlock, childIndex))}
        </ul>
      )
    case 'ol':
      return (
        <ol key={index} className="list-decimal pl-6">
          {children.map((child, childIndex) => renderBlock(child as ContentBlock, childIndex))}
        </ol>
      )
    case 'li':
      return (
        <li key={index}>
          {children.map((child, childIndex) =>
            isTextNode(child)
              ? renderTextNodes([child])
              : renderBlock(child as ContentBlock, childIndex),
          )}
        </li>
      )
    case 'lic':
      return (
        <span key={index}>
          {children.map((child, childIndex) =>
            isTextNode(child)
              ? renderTextNodes([child])
              : renderBlock(child as ContentBlock, childIndex),
          )}
        </span>
      )
    case 'a':
      return (
        <a
          key={index}
          href={block.url}
          className="text-blue-600 underline"
          target="_blank"
          rel="noreferrer"
        >
          {renderTextNodes(children)}
        </a>
      )
    default:
      return <div key={index}>{renderTextNodes(children)}</div>
  }
}

function renderPlateContent(content: unknown): ReactNode {
  if (!Array.isArray(content) || content.length === 0) {
    return <p className="text-slate-500">No content yet.</p>
  }

  return content.map((block, index) => renderBlock(block as ContentBlock, index))
}

function getApiError(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined
    if (typeof data?.error === 'string') return data.error
    if (typeof data?.detail === 'string') return data.detail
    if (data?.errors) return JSON.stringify(data.errors)
  }
  return fallback
}

export default function StudentChapterPage() {
  const params = useParams()
  const courseId = params.courseId as string
  const chapterId = params.chapterId as string
  const router = useRouter()
  const { user, isLoading: authLoading, logout } = useAuth()

  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notAvailable, setNotAvailable] = useState(false)

  useEffect(() => {
    if (authLoading) return
    if (!user || user.role !== 'student') {
      router.replace('/login')
    }
  }, [user, authLoading, router])

  const fetchChapter = useCallback(async () => {
    if (!courseId || !chapterId) return

    setLoading(true)
    setError('')
    setNotAvailable(false)

    try {
      const response = await api.get<Chapter>(
        `/api/courses/${courseId}/chapters/${chapterId}/`,
      )
      const data = {
        ...response.data,
        is_public: response.data.is_public ?? true,
        content: Array.isArray(response.data.content)
          ? response.data.content
          : [],
      }

      if (!data.is_public) {
        setNotAvailable(true)
        setChapter(data)
      } else {
        setChapter(data)
      }
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 403) {
        setNotAvailable(true)
      } else {
        setError(getApiError(err, 'Failed to load chapter.'))
      }
      setChapter(null)
    } finally {
      setLoading(false)
    }
  }, [courseId, chapterId])

  useEffect(() => {
    if (!authLoading && user?.role === 'student' && courseId && chapterId) {
      fetchChapter()
    }
  }, [authLoading, user, courseId, chapterId, fetchChapter])

  if (authLoading || !user || user.role !== 'student') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    )
  }

  if (notAvailable) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-6">
        <p className="text-lg text-slate-700">This chapter is not available</p>
        <Button asChild variant="outline">
          <Link href={`/student/courses/${courseId}`}>← Back to Course</Link>
        </Button>
      </div>
    )
  }

  if (error || !chapter) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-6">
        <p className="text-lg text-red-600">
          {error || 'Chapter not found.'}
        </p>
        <Button asChild variant="outline">
          <Link href={`/student/courses/${courseId}`}>← Back to Course</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <span className="text-lg font-bold text-blue-600">ClassAvo</span>
          <Button variant="outline" onClick={logout}>
            Log out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        <Button
          variant="ghost"
          className="mb-6 -ml-2"
          onClick={() => router.push(`/student/courses/${courseId}`)}
        >
          ← Back to Course
        </Button>

        <h1 className="text-3xl font-bold text-slate-900">{chapter.title}</h1>

        <hr className="my-8 border-slate-200" />

        <div className="prose max-w-none rounded-xl border border-slate-200 bg-white p-6">
          {renderPlateContent(chapter.content)}
        </div>
      </main>
    </div>
  )
}
