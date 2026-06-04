'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { isAxiosError } from 'axios'
import { useAuth } from '@/context/AuthContext'
import api from '@/lib/api'
import type { Course } from '@/types/course'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
    if (typeof data?.error === 'string') return data.error
    if (data?.errors) return JSON.stringify(data.errors)
  }
  return fallback
}

export default function InstructorDashboardPage() {
  const { user, isLoading: authLoading, logout } = useAuth()
  const router = useRouter()

  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [createTitle, setCreateTitle] = useState('')
  const [createDescription, setCreateDescription] = useState('')
  const [createPublished, setCreatePublished] = useState(true)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')

  useEffect(() => {
    if (authLoading) return
    if (!user || user.role !== 'instructor') {
      router.replace('/login')
    }
  }, [user, authLoading, router])

  const fetchCourses = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await api.get<Course[]>('/api/courses/my/courses/')
      setCourses(response.data)
    } catch (err) {
      setError(getApiError(err, 'Failed to load your courses.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!authLoading && user?.role === 'instructor') {
      fetchCourses()
    }
  }, [authLoading, user, fetchCourses])

  async function handleCreateCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreateError('')

    if (createTitle.trim().length < 3) {
      setCreateError('Title must be at least 3 characters.')
      return
    }

    setCreating(true)
    try {
      await api.post('/api/courses/', {
        title: createTitle.trim(),
        description: createDescription.trim(),
        is_published: createPublished,
      })
      setCreateOpen(false)
      setCreateTitle('')
      setCreateDescription('')
      setCreatePublished(true)
      await fetchCourses()
    } catch (err) {
      setCreateError(getApiError(err, 'Failed to create course.'))
    } finally {
      setCreating(false)
    }
  }

  async function handleDeleteCourse(course: Course) {
    const confirmed = window.confirm(
      `Delete "${course.title}"? This cannot be undone.`,
    )
    if (!confirmed) return

    setDeletingId(course.id)
    setError('')
    try {
      await api.delete(`/api/courses/${course.id}/`)
      setCourses((prev) => prev.filter((item) => item.id !== course.id))
    } catch (err) {
      setError(getApiError(err, 'Failed to delete course.'))
    } finally {
      setDeletingId(null)
    }
  }

  if (authLoading || !user || user.role !== 'instructor') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      </div>
    )
  }

  const totalStudents = courses.reduce(
    (sum, course) => sum + course.enrolled_count,
    0,
  )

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
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            Welcome, {user.full_name} 👋
          </h1>
          <p className="mt-2 text-slate-600">Manage your courses and chapters</p>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>Total Courses</CardDescription>
              <CardTitle className="text-3xl">
                {loading ? '—' : courses.length}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>Total Students</CardDescription>
              <CardTitle className="text-3xl">
                {loading ? '—' : totalStudents}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-slate-900">My Courses</h2>
          <Button onClick={() => setCreateOpen(true)}>+ New Course</Button>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <Card key={item}>
                <CardHeader>
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="mt-2 h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-4 w-1/2" />
                </CardContent>
                <CardFooter className="gap-2">
                  <Skeleton className="h-8 flex-1" />
                  <Skeleton className="h-8 flex-1" />
                </CardFooter>
              </Card>
            ))}
          </div>
        ) : courses.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-12 text-center text-slate-500">
              No courses yet. Create your first course!
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <Card key={course.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="line-clamp-1">{course.title}</CardTitle>
                    <Badge
                      className={
                        course.is_published
                          ? 'bg-green-100 text-green-800 hover:bg-green-100'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-100'
                      }
                    >
                      {course.is_published ? 'Published' : 'Draft'}
                    </Badge>
                  </div>
                  <CardDescription className="line-clamp-2">
                    {course.description || 'No description'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-sm text-slate-600">
                  {course.enrolled_count} student
                  {course.enrolled_count !== 1 ? 's' : ''} · {course.chapter_count}{' '}
                  chapter{course.chapter_count !== 1 ? 's' : ''}
                </CardContent>
                <CardFooter className="gap-2">
                  <Button asChild className="flex-1">
                    <Link href={`/instructor/courses/${course.id}`}>
                      Manage Chapters
                    </Link>
                  </Button>
                  <Button
                    variant="destructive"
                    className="flex-1"
                    disabled={deletingId === course.id}
                    onClick={() => handleDeleteCourse(course)}
                  >
                    {deletingId === course.id ? 'Deleting...' : 'Delete'}
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Course</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateCourse} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="course-title">Title</Label>
              <Input
                id="course-title"
                required
                minLength={3}
                value={createTitle}
                onChange={(event) => setCreateTitle(event.target.value)}
                placeholder="Introduction to Computer Science"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="course-description">Description</Label>
              <Textarea
                id="course-description"
                value={createDescription}
                onChange={(event) => setCreateDescription(event.target.value)}
                placeholder="What will students learn?"
                rows={4}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border px-3 py-2">
              <Label htmlFor="course-published">Published</Label>
              <Switch
                id="course-published"
                checked={createPublished}
                onCheckedChange={setCreatePublished}
              />
            </div>

            {createError && (
              <p className="text-sm text-red-600">{createError}</p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? 'Creating...' : 'Create Course'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
