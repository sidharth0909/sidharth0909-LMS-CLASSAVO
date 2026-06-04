'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { isAxiosError } from 'axios'
import { ArrowLeft } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import api from '@/lib/api'
import PlateEditor from '@/components/editor/PlateEditor'
import { deepSanitize } from '@/lib/plate/deepSanitize'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

interface Chapter {
  id: number
  title: string
  content: any[]
  is_public: boolean
  order: number
}

function getApiError(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined
    if (typeof data?.error === 'string') return data.error
    if (data?.errors) return JSON.stringify(data.errors)
  }
  return fallback
}

function normalizeContent(content: unknown) {
  return deepSanitize(content)
}

export default function InstructorChapterEditorPage() {
  const params = useParams<{ courseId: string; chapterId: string }>()
  const courseId = params.courseId
  const chapterId = params.chapterId
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()

  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState(() => deepSanitize(null))
  const [isPublic, setIsPublic] = useState(false)
  const [order, setOrder] = useState(0)

  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle')

  const titleRef = useRef(title)
  const contentRef = useRef(content)
  const isPublicRef = useRef(isPublic)

  titleRef.current = title
  contentRef.current = content
  isPublicRef.current = isPublic

  useEffect(() => {
    if (authLoading) return
    if (!user || user.role !== 'instructor') {
      router.replace('/login')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (saveStatus !== 'saved') return
    const timer = window.setTimeout(() => setSaveStatus('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [saveStatus])

  const fetchChapter = useCallback(async () => {
    setLoading(true)
    setError('')
    setNotFound(false)

    try {
      const response = await api.get<Chapter>(
        `/api/courses/${courseId}/chapters/${chapterId}/`,
      )
      const data = response.data
      setChapter(data)
      setTitle(data.title)
      setContent(normalizeContent(data.content))
      setIsPublic(data.is_public)
      setOrder(data.order)
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 404) {
        setNotFound(true)
      } else {
        setError(getApiError(err, 'Failed to load chapter.'))
      }
    } finally {
      setLoading(false)
    }
  }, [courseId, chapterId])

  useEffect(() => {
    if (!authLoading && user?.role === 'instructor' && courseId && chapterId) {
      fetchChapter()
    }
  }, [authLoading, user, courseId, chapterId, fetchChapter])

  const saveChapter = useCallback(
    async (
      overrides?: Partial<Pick<Chapter, 'title' | 'content' | 'is_public'>>,
    ): Promise<boolean> => {
      setSaveStatus('saving')
      setError('')

      const payload = {
        title: overrides?.title ?? titleRef.current,
        content: deepSanitize(overrides?.content ?? contentRef.current),
        is_public: overrides?.is_public ?? isPublicRef.current,
        order,
      }

      try {
        const response = await api.patch<Chapter>(
          `/api/courses/${courseId}/chapters/${chapterId}/`,
          payload,
        )
        setChapter(response.data)
        setTitle(response.data.title)
        setContent(normalizeContent(response.data.content))
        setIsPublic(response.data.is_public)
        setSaveStatus('saved')
        return true
      } catch (err) {
        setSaveStatus('idle')
        setError(getApiError(err, 'Failed to save chapter.'))
        return false
      }
    },
    [courseId, chapterId, order],
  )

  async function handleTitleBlur() {
    if (!chapter || title.trim() === chapter.title) return
    if (!title.trim()) {
      setTitle(chapter.title)
      return
    }
    const ok = await saveChapter({ title: title.trim() })
    if (!ok) setTitle(chapter.title)
  }

  async function handlePublicToggle(checked: boolean) {
    const previous = isPublic
    setIsPublic(checked)
    const ok = await saveChapter({ is_public: checked })
    if (!ok) setIsPublic(previous)
  }

  if (authLoading || !user || user.role !== 'instructor') {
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

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-6">
        <p className="text-lg text-slate-700">Chapter not found.</p>
        <Button asChild variant="outline">
          <Link href={`/instructor/courses/${courseId}`}>
            <ArrowLeft className="size-4" />
            Back to Course
          </Link>
        </Button>
      </div>
    )
  }

  if (!chapter) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-6">
        <p className="text-lg text-red-600">{error || 'Unable to load chapter.'}</p>
        <Button asChild variant="outline">
          <Link href={`/instructor/courses/${courseId}`}>
            <ArrowLeft className="size-4" />
            Back to Course
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link href={`/instructor/courses/${courseId}`}>
              <ArrowLeft className="size-4" />
              Back
            </Link>
          </Button>

          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={handleTitleBlur}
            className="min-w-[200px] flex-1 text-base font-medium"
            placeholder="Chapter title"
          />

          <div className="flex items-center gap-2">
            <Label htmlFor="chapter-public" className="text-sm text-slate-600">
              Public
            </Label>
            <Switch
              id="chapter-public"
              checked={isPublic}
              disabled={saveStatus === 'saving'}
              onCheckedChange={handlePublicToggle}
            />
          </div>

          <Badge
            className={
              isPublic
                ? 'bg-green-100 text-green-800 hover:bg-green-100'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-100'
            }
          >
            {isPublic ? 'Public' : 'Private'}
          </Badge>

          <div className="flex items-center gap-3">
            {saveStatus === 'saving' && (
              <span className="text-sm text-slate-500">Saving...</span>
            )}
            {saveStatus === 'saved' && (
              <span className="text-sm font-medium text-green-600 transition-opacity duration-300">
                Saved ✓
              </span>
            )}
            <Button
              onClick={() => saveChapter()}
              disabled={saveStatus === 'saving'}
            >
              Save
            </Button>
          </div>
        </div>

        {error && (
          <p className="mx-auto mt-2 max-w-5xl text-sm text-red-600">{error}</p>
        )}
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <PlateEditor
          key={chapterId}
          documentKey={chapterId}
          value={content}
          onChange={setContent}
          placeholder="Write your chapter content..."
        />
      </main>
    </div>
  )
}
