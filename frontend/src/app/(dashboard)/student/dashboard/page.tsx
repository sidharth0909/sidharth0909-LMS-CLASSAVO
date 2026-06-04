'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { isAxiosError } from 'axios'
import { useAuth } from '@/context/AuthContext'
import api from '@/lib/api'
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

interface Instructor {
  id: number
  full_name: string
  email: string
}

interface Course {
  id: number
  title: string
  description: string
  instructor: Instructor
  enrolled_count: number
  chapter_count: number
  is_published: boolean
}

interface Enrollment {
  id: number
  course: Course
  enrolled_at: string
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

export default function StudentDashboardPage() {
  const { user, isLoading: authLoading, logout } = useAuth()
  const router = useRouter()

  const [courses, setCourses] = useState<Course[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [activeTab, setActiveTab] = useState<'browse' | 'my-learning'>('browse')
  const [searchQuery, setSearchQuery] = useState('')
  const [enrollingId, setEnrollingId] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (authLoading) return
    if (!user || user.role !== 'student') {
      router.replace('/login')
    }
  }, [user, authLoading, router])

  const fetchData = useCallback(async () => {
    setIsLoading(true)
    setError('')

    try {
      const [coursesRes, enrollmentsRes] = await Promise.all([
        api.get<Course[]>('/api/courses/'),
        api.get<Enrollment[]>('/api/courses/my/enrollments/'),
      ])
      setCourses(coursesRes.data)
      setEnrollments(enrollmentsRes.data)
    } catch (err) {
      setError(getApiError(err, 'Failed to load courses.'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!authLoading && user?.role === 'student') {
      fetchData()
    }
  }, [authLoading, user, fetchData])

  const isEnrolled = useCallback(
    (courseId: number) => enrollments.some((e) => e.course.id === courseId),
    [enrollments],
  )

  const filteredCourses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return courses
    return courses.filter((course) =>
      course.title.toLowerCase().includes(query),
    )
  }, [courses, searchQuery])

  const enrolledCourses = useMemo(
    () => enrollments.map((enrollment) => enrollment.course),
    [enrollments],
  )

  async function enrollCourse(courseId: number) {
    setEnrollingId(courseId)
    setError('')

    try {
      const response = await api.post<Enrollment>(
        `/api/courses/${courseId}/enroll/`,
      )
      setEnrollments((prev) => [...prev, response.data])
    } catch (err) {
      setError(getApiError(err, 'Failed to enroll in course.'))
    } finally {
      setEnrollingId(null)
    }
  }

  if (authLoading || !user || user.role !== 'student') {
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
          <span className="text-lg font-bold text-blue-600">ClassAvo</span>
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
            Welcome back, {user.full_name}!
          </h1>
          <p className="mt-2 text-slate-600">Ready to learn?</p>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-6 flex gap-2">
          <Button
            variant={activeTab === 'browse' ? 'default' : 'outline'}
            className={
              activeTab === 'browse'
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : ''
            }
            onClick={() => setActiveTab('browse')}
          >
            Browse Courses
          </Button>
          <Button
            variant={activeTab === 'my-learning' ? 'default' : 'outline'}
            className={
              activeTab === 'my-learning'
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : ''
            }
            onClick={() => setActiveTab('my-learning')}
          >
            My Learning
          </Button>
        </div>

        {activeTab === 'browse' && (
          <div className="mb-6">
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search courses..."
              className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
            />
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-56 animate-pulse rounded-xl bg-slate-200"
              />
            ))}
          </div>
        ) : activeTab === 'browse' ? (
          filteredCourses.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center text-slate-500">
                No courses match your search.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCourses.map((course) => {
                const enrolled = isEnrolled(course.id)

                return (
                  <Card key={course.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-xl">{course.title}</CardTitle>
                        {enrolled && (
                          <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
                            Enrolled
                          </Badge>
                        )}
                      </div>
                      <CardDescription className="line-clamp-2 text-gray-600">
                        {course.description || 'No description available.'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <p className="text-xs text-slate-500">
                        By {course.instructor.full_name}
                      </p>
                      <div className="flex gap-3 text-sm text-slate-600">
                        <span>{course.enrolled_count} students</span>
                        <span>|</span>
                        <span>{course.chapter_count} chapters</span>
                      </div>
                    </CardContent>
                    <CardFooter>
                      {enrolled ? (
                        <Button
                          className="w-full bg-blue-600 hover:bg-blue-700"
                          onClick={() =>
                            router.push(`/student/courses/${course.id}`)
                          }
                        >
                          Continue Learning
                        </Button>
                      ) : (
                        <Button
                          className="w-full"
                          variant="outline"
                          disabled={enrollingId === course.id}
                          onClick={() => enrollCourse(course.id)}
                        >
                          {enrollingId === course.id
                            ? 'Enrolling...'
                            : 'Enroll Now'}
                        </Button>
                      )}
                    </CardFooter>
                  </Card>
                )
              })}
            </div>
          )
        ) : enrolledCourses.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-12 text-center text-slate-500">
              No courses yet. Browse courses to get started!
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {enrolledCourses.map((course) => (
              <Card key={course.id}>
                <CardHeader>
                  <CardTitle className="text-xl">{course.title}</CardTitle>
                  <CardDescription className="line-clamp-2 text-gray-600">
                    {course.description || 'No description available.'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-xs text-slate-500">
                    By {course.instructor.full_name}
                  </p>
                  <div className="flex gap-3 text-sm text-slate-600">
                    <span>{course.enrolled_count} students</span>
                    <span>|</span>
                    <span>{course.chapter_count} chapters</span>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    onClick={() => router.push(`/student/courses/${course.id}`)}
                  >
                    Continue Learning
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
