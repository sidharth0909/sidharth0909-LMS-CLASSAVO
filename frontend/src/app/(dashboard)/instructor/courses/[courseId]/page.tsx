'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { isAxiosError } from 'axios'
import { ArrowLeft, GripVertical, Plus } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import api from '@/lib/api'
import { getAccessToken } from '@/lib/auth'
import type { Chapter, CourseDetail } from '@/types/course'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'

function getApiError(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined
    if (typeof data?.detail === 'string') return data.detail
    if (typeof data?.error === 'string') return data.error
    if (data?.errors) return JSON.stringify(data.errors)
    if (error.response?.status === 401) return 'Please log in again.'
    if (error.response?.status === 404) return 'Course not found.'
  }
  return fallback
}

function getLoadError(error: unknown): string {
  if (isAxiosError(error)) {
    console.error('Full error:', error.response?.status, error.response?.data)

    const status = error.response?.status
    const data = error.response?.data

    if (typeof data === 'string' && data.includes('<!DOCTYPE html>')) {
      return `Failed to load course: Server error (${status ?? 500}). Check the Django terminal for details.`
    }

    const payload = data as Record<string, unknown> | undefined
    if (typeof payload?.detail === 'string') {
      return `Failed to load course: ${payload.detail}`
    }
    if (typeof payload?.error === 'string') {
      return `Failed to load course: ${payload.error}`
    }
    if (payload?.errors) {
      return `Failed to load course: ${JSON.stringify(payload.errors)}`
    }

    return `Failed to load course: ${error.message}`
  }

  console.error('Full error:', error)
  return 'Failed to load course: An unexpected error occurred.'
}

export default function InstructorCoursePage() {
  const params = useParams()
  const courseId = params.courseId as string
  const router = useRouter()
  const { user, isLoading: authLoading, logout } = useAuth()

  const [course, setCourse] = useState<CourseDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [settingsTitle, setSettingsTitle] = useState('')
  const [settingsDescription, setSettingsDescription] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsMessage, setSettingsMessage] = useState('')

  const [addOpen, setAddOpen] = useState(false)
  const [newChapterTitle, setNewChapterTitle] = useState('')
  const [creatingChapter, setCreatingChapter] = useState(false)
  const [addError, setAddError] = useState('')

  const [togglingChapterId, setTogglingChapterId] = useState<number | null>(null)
  const [deletingChapterId, setDeletingChapterId] = useState<number | null>(null)

  useEffect(() => {
    if (authLoading) return
    if (!user || user.role !== 'instructor') {
      router.replace('/login')
    }
  }, [user, authLoading, router])

  const fetchCourse = useCallback(async () => {
    if (!courseId) {
      setError('Invalid course ID.')
      setLoading(false)
      return
    }

    if (!getAccessToken()) {
      setError('You are not authenticated. Please log in again.')
      setLoading(false)
      router.replace('/login')
      return
    }

    setLoading(true)
    setError('')

    try {
      const response = await api.get<CourseDetail>(`/api/courses/${courseId}/`)
      console.log('Course data:', response.data)

      const data: CourseDetail = {
        ...response.data,
        chapters: response.data.chapters ?? [],
      }

      setCourse(data)
      setSettingsTitle(data.title)
      setSettingsDescription(data.description)
    } catch (err) {
      setError(getLoadError(err))
      setCourse(null)
    } finally {
      setLoading(false)
    }
  }, [courseId, router])

  useEffect(() => {
    if (authLoading) return
    if (!user || user.role !== 'instructor') return
    if (!courseId) {
      setLoading(false)
      setError('Invalid course ID.')
      return
    }

    fetchCourse()
  }, [authLoading, user, courseId, fetchCourse])

  async function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!course || !courseId) return

    setSavingSettings(true)
    setSettingsMessage('')
    setError('')

    try {
      const response = await api.patch<CourseDetail>(`/api/courses/${courseId}/`, {
        title: settingsTitle.trim(),
        description: settingsDescription.trim(),
      })
      setCourse((prev) =>
        prev ? { ...prev, ...response.data, chapters: prev.chapters } : prev,
      )
      setSettingsMessage('Course settings saved.')
    } catch (err) {
      setError(getApiError(err, 'Failed to save course settings.'))
    } finally {
      setSavingSettings(false)
    }
  }

  async function handleAddChapter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!courseId) return

    if (!newChapterTitle.trim()) {
      setAddError('Chapter title is required.')
      return
    }

    setCreatingChapter(true)
    setAddError('')

    try {
      const response = await api.post<Chapter>(
        `/api/courses/${courseId}/chapters/`,
        {
          title: newChapterTitle.trim(),
          content: {},
          is_public: false,
        },
      )
      setAddOpen(false)
      setNewChapterTitle('')
      router.push(
        `/instructor/courses/${courseId}/chapters/${response.data.id}`,
      )
    } catch (err) {
      setAddError(getApiError(err, 'Failed to create chapter.'))
    } finally {
      setCreatingChapter(false)
    }
  }

  async function handleTogglePublic(chapter: Chapter, isPublic: boolean) {
    if (!courseId) return

    setTogglingChapterId(chapter.id)
    setError('')

    try {
      const response = await api.patch<Chapter>(
        `/api/courses/${courseId}/chapters/${chapter.id}/`,
        { is_public: isPublic },
      )
      setCourse((prev) =>
        prev
          ? {
              ...prev,
              chapters: prev.chapters.map((item) =>
                item.id === chapter.id ? response.data : item,
              ),
            }
          : prev,
      )
    } catch (err) {
      setError(getApiError(err, 'Failed to update chapter visibility.'))
    } finally {
      setTogglingChapterId(null)
    }
  }

  async function handleDeleteChapter(chapter: Chapter) {
    if (!courseId) return

    const confirmed = window.confirm(
      `Delete chapter "${chapter.title}"? This cannot be undone.`,
    )
    if (!confirmed) return

    setDeletingChapterId(chapter.id)
    setError('')

    try {
      await api.delete(`/api/courses/${courseId}/chapters/${chapter.id}/`)
      setCourse((prev) =>
        prev
          ? {
              ...prev,
              chapters: prev.chapters.filter((item) => item.id !== chapter.id),
              chapter_count: prev.chapter_count - 1,
            }
          : prev,
      )
    } catch (err) {
      setError(getApiError(err, 'Failed to delete chapter.'))
    } finally {
      setDeletingChapterId(null)
    }
  }

  if (authLoading || !user || user.role !== 'instructor') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <span className="text-lg font-bold text-indigo-600">ClassAvo</span>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600">{user.full_name}</span>
            <Button variant="outline" onClick={logout}>
              Log out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Button asChild variant="ghost" className="mb-6 -ml-2">
          <Link href="/instructor/dashboard">
            <ArrowLeft className="size-4" />
            Back to Dashboard
          </Link>
        </Button>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <p>{error}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => fetchCourse()}
            >
              Retry
            </Button>
          </div>
        )}

        {loading ? (
          <div className="space-y-6">
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : !course ? (
          <Card>
            <CardContent className="py-12 text-center text-slate-500">
              Course not found.
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-bold text-slate-900">
                  {course.title}
                </h1>
                <p className="mt-2 text-slate-600">
                  {course.enrolled_count} enrolled student
                  {course.enrolled_count !== 1 ? 's' : ''}
                </p>
              </div>
              <Button onClick={() => setAddOpen(true)}>
                <Plus className="size-4" />
                Add Chapter
              </Button>
            </div>

            <Card className="mb-8">
              <CardHeader>
                <CardTitle>Course Settings</CardTitle>
                <CardDescription>
                  Update the course title and description
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="settings-title">Title</Label>
                    <Input
                      id="settings-title"
                      value={settingsTitle}
                      onChange={(event) => setSettingsTitle(event.target.value)}
                      required
                      minLength={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="settings-description">Description</Label>
                    <Textarea
                      id="settings-description"
                      value={settingsDescription}
                      onChange={(event) =>
                        setSettingsDescription(event.target.value)
                      }
                      rows={4}
                    />
                  </div>
                  {settingsMessage && (
                    <p className="text-sm text-green-700">{settingsMessage}</p>
                  )}
                  <Button type="submit" disabled={savingSettings}>
                    {savingSettings ? 'Saving...' : 'Save Settings'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-slate-900">Chapters</h2>
              <span className="text-sm text-slate-500">
                {course.chapters.length} total
              </span>
            </div>

            {course.chapters.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="py-12 text-center text-slate-500">
                  No chapters yet. Add your first chapter to get started.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {[...course.chapters]
                  .sort((a, b) => a.order - b.order)
                  .map((chapter, index) => (
                    <Card key={chapter.id}>
                      <CardContent className="flex flex-wrap items-center gap-4 py-4">
                        <GripVertical className="size-5 shrink-0 text-slate-300" />

                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">
                              {chapter.title}
                            </p>
                            <Badge
                              className={
                                chapter.is_public
                                  ? 'mt-1 bg-green-100 text-green-800 hover:bg-green-100'
                                  : 'mt-1 bg-slate-100 text-slate-600 hover:bg-slate-100'
                              }
                            >
                              {chapter.is_public ? 'Public' : 'Private'}
                            </Badge>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Label
                            htmlFor={`public-${chapter.id}`}
                            className="text-xs text-slate-500"
                          >
                            Public
                          </Label>
                          <Switch
                            id={`public-${chapter.id}`}
                            checked={chapter.is_public}
                            disabled={togglingChapterId === chapter.id}
                            onCheckedChange={(checked) =>
                              handleTogglePublic(chapter, checked)
                            }
                          />
                        </div>

                        <div className="flex gap-2">
                          <Button asChild variant="outline" size="sm">
                            <Link
                              href={`/instructor/courses/${courseId}/chapters/${chapter.id}`}
                            >
                              Edit
                            </Link>
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={deletingChapterId === chapter.id}
                            onClick={() => handleDeleteChapter(chapter)}
                          >
                            {deletingChapterId === chapter.id
                              ? 'Deleting...'
                              : 'Delete'}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            )}
          </>
        )}
      </main>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Chapter</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleAddChapter} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="chapter-title">Chapter Title</Label>
              <Input
                id="chapter-title"
                required
                value={newChapterTitle}
                onChange={(event) => setNewChapterTitle(event.target.value)}
                placeholder="Chapter 1: Getting Started"
              />
            </div>

            {addError && <p className="text-sm text-red-600">{addError}</p>}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creatingChapter}>
                {creatingChapter ? 'Creating...' : 'Create & Edit'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
