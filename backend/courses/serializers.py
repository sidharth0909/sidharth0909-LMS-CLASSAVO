# backend/courses/serializers.py

from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Course, Chapter, Enrollment

User = get_user_model()


class InstructorSerializer(serializers.ModelSerializer):
    """Nested instructor representation for course list/detail views."""

    class Meta:
        model = User
        fields = ['id', 'full_name', 'email']
        read_only_fields = fields


class StudentBriefSerializer(serializers.ModelSerializer):
    """Minimal student info for enrollment responses."""

    class Meta:
        model = User
        fields = ['email', 'full_name']
        read_only_fields = fields


class ChapterSerializer(serializers.ModelSerializer):
    """Full chapter access for instructors."""

    class Meta:
        model = Chapter
        fields = ['id', 'title', 'content', 'is_public', 'order', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']


class ChapterPublicSerializer(serializers.ModelSerializer):
    """Limited chapter view for students — only public chapters."""

    class Meta:
        model = Chapter
        fields = ['id', 'title', 'content', 'order']
        read_only_fields = fields


class CourseSerializer(serializers.ModelSerializer):
    """Course list representation with instructor and aggregate counts."""

    instructor = InstructorSerializer(read_only=True)
    enrolled_count = serializers.IntegerField(read_only=True)
    chapter_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Course
        fields = [
            'id', 'title', 'description', 'instructor', 'is_published',
            'thumbnail', 'enrolled_count', 'chapter_count', 'created_at',
        ]


class CourseDetailSerializer(CourseSerializer):
    """Single course view — includes all chapters for the instructor."""

    chapters = ChapterSerializer(many=True, read_only=True, source='chapters')

    class Meta(CourseSerializer.Meta):
        fields = CourseSerializer.Meta.fields + ['chapters']


class EnrollmentSerializer(serializers.ModelSerializer):
    """Read-only enrollment record with nested course and student info."""

    course = CourseSerializer(read_only=True)
    student = StudentBriefSerializer(read_only=True)

    class Meta:
        model = Enrollment
        fields = ['id', 'course', 'student', 'enrolled_at']
        read_only_fields = fields


class CreateCourseSerializer(serializers.ModelSerializer):
    """Instructor creates a course — instructor is set from the request user."""

    title = serializers.CharField(required=True, min_length=3)

    class Meta:
        model = Course
        fields = ['title', 'description', 'is_published', 'thumbnail']

    def create(self, validated_data):
        validated_data['instructor'] = self.context['request'].user
        return super().create(validated_data)


class CreateChapterSerializer(serializers.ModelSerializer):
    """Instructor adds a chapter — course is passed via serializer context."""

    content = serializers.JSONField(required=False, default=dict)

    class Meta:
        model = Chapter
        fields = ['title', 'content', 'is_public', 'order']

    def create(self, validated_data):
        course = self.context['course']
        return Chapter.objects.create(course=course, **validated_data)
