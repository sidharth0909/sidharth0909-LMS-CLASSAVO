export interface Instructor {
  id: number
  full_name: string
  email: string
}

export interface Course {
  id: number
  title: string
  description: string
  instructor: Instructor
  is_published: boolean
  thumbnail: string | null
  enrolled_count: number
  chapter_count: number
  created_at: string
}

export interface Chapter {
  id: number
  title: string
  content: unknown
  is_public: boolean
  order: number
  created_at: string
  updated_at: string
}

export interface CourseDetail extends Course {
  chapters: Chapter[]
}

export interface CreateCoursePayload {
  title: string
  description: string
  is_published: boolean
}
