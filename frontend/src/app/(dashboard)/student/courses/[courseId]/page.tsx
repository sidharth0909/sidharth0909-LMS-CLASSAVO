'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { isAxiosError } from 'axios'
import { Lock } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import api from '@/lib/api'
import { Button } from '@/components/ui/button'

interface Instructor {
  id: number
  full_name: string
  email: string
}

interface Chapter {
  id: number
  title: string
  content: unknown
  is_public: boolean
  order: number
}

interface Course {
  id: number
  title: string
  description: string
  instructor: Instructor
  enrolled_count: number
  chapter_count: number
  is_published: boolean
  chapters: Chapter[]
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

export default function StudentCoursePage() {
  const params = useParams()
  const courseId = params.courseId as string
  const router = useRouter()
  const { user, isLoading: authLoading, logout } = useAuth()

  const [course, setCourse] = useState<Course | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (authLoading) return
    if (!user || user.role !== 'student') {
      router.replace('/login')
    }
  }, [user, authLoading, router])

  const fetchCourse = useCallback(async () => {
    if (!courseId) return

    setLoading(true)
    setError('')

    try {
      const response = await api.get<Course>(`/api/courses/${courseId}/`)
      setCourse({
        ...response.data,
        chapters: (response.data.chapters ?? []).map((chapter) => ({
          ...chapter,
          is_public: chapter.is_public ?? true,
        })),
      })
    } catch (err) {
      setError(getApiError(err, 'Failed to load course.'))
      setCourse(null)
    } finally {
      setLoading(false)
    }
  }, [courseId])

  useEffect(() => {
    if (!authLoading && user?.role === 'student' && courseId) {
      fetchCourse()
    }
  }, [authLoading, user, courseId, fetchCourse])

  const sortedChapters = useMemo(() => {
    if (!course?.chapters) return []
    return [...course.chapters].sort((a, b) => a.order - b.order)
  }, [course?.chapters])

  const publicChapterCount = sortedChapters.filter((ch) => ch.is_public).length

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

  if (error || !course) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-6">
        <p className="text-lg text-red-600">
          {error || 'Course not found.'}
        </p>
        <Button asChild variant="outline">
          <Link href="/student/dashboard">← Back to Dashboard</Link>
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
          onClick={() => router.push('/student/dashboard')}
        >
          ← Back to Dashboard
        </Button>

        <h1 className="text-3xl font-bold text-slate-900">{course.title}</h1>
        <p className="mt-2 text-slate-600">By {course.instructor.full_name}</p>
        <p className="mt-4 leading-relaxed text-slate-700">
          {course.description || 'No description available.'}
        </p>

        <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-600">
          <span>{course.enrolled_count} students enrolled</span>
          <span>|</span>
          <span>{course.chapter_count} chapters</span>
        </div>

        <hr className="my-8 border-slate-200" />

        <h2 className="mb-4 text-xl font-semibold text-slate-900">
          Course Content
        </h2>

        {sortedChapters.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-slate-500">
            No chapters available yet
          </div>
        ) : (
          <>
            {publicChapterCount === 0 && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                No chapters available yet
              </div>
            )}
            <div className="space-y-3">
              {sortedChapters.map((chapter, index) =>
              chapter.is_public ? (
                <div
                  key={chapter.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 transition hover:shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
                      {index + 1}
                    </span>
                    <span className="font-medium text-slate-900">
                      {chapter.title}
                    </span>
                  </div>
                  <Button
                    className="bg-blue-600 hover:bg-blue-700"
                    onClick={() =>
                      router.push(
                        `/student/courses/${courseId}/chapters/${chapter.id}`,
                      )
                    }
                  >
                    Read
                  </Button>
                </div>
              ) : (
                <div
                  key={chapter.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-100 p-4 opacity-60"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-500">
                      {index + 1}
                    </span>
                    <span className="font-medium text-slate-600">
                      {chapter.title}
                    </span>
                    <Lock className="size-4 text-slate-400" />
                  </div>
                  <span className="text-sm text-slate-500">Not available yet</span>
                </div>
              ),
            )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
