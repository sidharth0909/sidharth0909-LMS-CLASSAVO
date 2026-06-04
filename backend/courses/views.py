# backend/courses/views.py

from django.db.models import Max
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Course, Chapter, Enrollment
from .serializers import (
    ChapterSerializer,
    ChapterPublicSerializer,
    CourseSerializer,
    CourseDetailSerializer,
    EnrollmentSerializer,
    CreateCourseSerializer,
    CreateChapterSerializer,
)


# ── Permission helpers ────────────────────────────────────────

def is_instructor(user):
    return user.role == 'instructor'


def is_student(user):
    return user.role == 'student'


def is_owner(user, course):
    return course.instructor == user


def is_enrolled(user, course):
    return Enrollment.objects.filter(student=user, course=course).exists()


# ── Course views ──────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def course_list_create(request):
    """
    GET  /api/courses/          — list published courses
    POST /api/courses/          — create course (instructors only)
    """
    if request.method == 'GET':
        courses = Course.objects.filter(is_published=True)
        serializer = CourseSerializer(courses, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    if not is_instructor(request.user):
        return Response(
            {'error': 'Only instructors can create courses.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    serializer = CreateCourseSerializer(
        data=request.data,
        context={'request': request},
    )
    if serializer.is_valid():
        course = serializer.save()
        return Response(
            CourseSerializer(course).data,
            status=status.HTTP_201_CREATED,
        )
    return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def course_detail(request, course_id):
    """
    GET    /api/courses/<id>/   — course detail (chapters vary by role/enrollment)
    PUT    /api/courses/<id>/   — full update (owner only)
    PATCH  /api/courses/<id>/   — partial update (owner only)
    DELETE /api/courses/<id>/   — delete course (owner only)
    """
    course = get_object_or_404(Course, pk=course_id)

    if request.method == 'GET':
        if is_owner(request.user, course):
            serializer = CourseDetailSerializer(course)
            return Response(serializer.data, status=status.HTTP_200_OK)

        if is_enrolled(request.user, course):
            data = CourseSerializer(course).data
            chapters = []
            for chapter in course.chapters.all():
                chapters.append({
                    'id': chapter.id,
                    'title': chapter.title,
                    'order': chapter.order,
                    'is_public': chapter.is_public,
                    'content': chapter.content if chapter.is_public else {},
                })
            data['chapters'] = chapters
            return Response(data, status=status.HTTP_200_OK)

        serializer = CourseSerializer(course)
        return Response(serializer.data, status=status.HTTP_200_OK)

    if not is_owner(request.user, course):
        return Response(
            {'error': 'Only the course owner can modify this course.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    if request.method == 'DELETE':
        course.delete()
        return Response(status=status.HTTP_200_OK)

    partial = request.method == 'PATCH'
    serializer = CreateCourseSerializer(course, data=request.data, partial=partial)
    if serializer.is_valid():
        course = serializer.save()
        return Response(CourseSerializer(course).data, status=status.HTTP_200_OK)
    return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


# ── Chapter views ─────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def chapter_list_create(request, course_id):
    """
    GET  /api/courses/<id>/chapters/  — list chapters (filtered by role)
    POST /api/courses/<id>/chapters/  — create chapter (owner only)
    """
    course = get_object_or_404(Course, pk=course_id)

    if request.method == 'GET':
        if is_owner(request.user, course):
            chapters = course.chapters.all()
            serializer = ChapterSerializer(chapters, many=True)
        else:
            chapters = course.chapters.filter(is_public=True)
            serializer = ChapterPublicSerializer(chapters, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    if not is_owner(request.user, course):
        return Response(
            {'error': 'Only the course owner can create chapters.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    data = request.data.copy()
    if 'order' not in data:
        max_order = course.chapters.aggregate(Max('order'))['order__max']
        data['order'] = (max_order if max_order is not None else -1) + 1

    serializer = CreateChapterSerializer(data=data, context={'course': course})
    if serializer.is_valid():
        chapter = serializer.save()
        return Response(
            ChapterSerializer(chapter).data,
            status=status.HTTP_201_CREATED,
        )
    return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def chapter_detail(request, course_id, chapter_id):
    """
    GET    /api/courses/<id>/chapters/<id>/  — chapter detail
    PUT    /api/courses/<id>/chapters/<id>/  — full update (owner only)
    PATCH  /api/courses/<id>/chapters/<id>/  — partial update (owner only)
    DELETE /api/courses/<id>/chapters/<id>/  — delete chapter (owner only)
    """
    course = get_object_or_404(Course, pk=course_id)
    chapter = get_object_or_404(Chapter, pk=chapter_id, course=course)

    if request.method == 'GET':
        if is_owner(request.user, course):
            serializer = ChapterSerializer(chapter)
            return Response(serializer.data, status=status.HTTP_200_OK)

        if is_enrolled(request.user, course) and chapter.is_public:
            data = ChapterPublicSerializer(chapter).data
            data['is_public'] = chapter.is_public
            return Response(data, status=status.HTTP_200_OK)

        return Response(
            {'error': 'You do not have permission to view this chapter.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    if not is_owner(request.user, course):
        return Response(
            {'error': 'Only the course owner can modify this chapter.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    if request.method == 'DELETE':
        chapter.delete()
        return Response(status=status.HTTP_200_OK)

    partial = request.method == 'PATCH'
    serializer = ChapterSerializer(chapter, data=request.data, partial=partial)
    if serializer.is_valid():
        chapter = serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)
    return Response({'errors': serializer.errors}, status=status.HTTP_400_BAD_REQUEST)


# ── Enrollment views ──────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def enroll_course(request, course_id):
    """
    POST /api/courses/<id>/enroll/  — student enrolls in a course
    """
    if not is_student(request.user):
        return Response(
            {'error': 'Only students can enroll in courses.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    course = get_object_or_404(Course, pk=course_id)

    if Enrollment.objects.filter(student=request.user, course=course).exists():
        return Response(
            {'error': 'You are already enrolled in this course.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    enrollment = Enrollment.objects.create(student=request.user, course=course)
    serializer = EnrollmentSerializer(enrollment)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_enrollments(request):
    """
    GET /api/courses/my-enrollments/  — student's enrolled courses
    """
    if not is_student(request.user):
        return Response(
            {'error': 'Only students can view enrollments.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    enrollments = Enrollment.objects.filter(student=request.user).select_related(
        'course', 'course__instructor', 'student',
    )
    serializer = EnrollmentSerializer(enrollments, many=True)
    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_courses(request):
    """
    GET /api/courses/my-courses/  — instructor's own courses
    """
    if not is_instructor(request.user):
        return Response(
            {'error': 'Only instructors can view their courses.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    courses = Course.objects.filter(instructor=request.user)
    serializer = CourseSerializer(courses, many=True)
    return Response(serializer.data, status=status.HTTP_200_OK)
