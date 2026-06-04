# backend/courses/models.py

from django.conf import settings
from django.db import models


class Course(models.Model):
    title = models.CharField(max_length=200)
    description = models.TextField()
    instructor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_published = models.BooleanField(default=True)
    thumbnail = models.CharField(max_length=500, blank=True, null=True)

    class Meta:
        ordering = ['-created_at']
        db_table = 'courses'

    def __str__(self):
        return self.title

    @property
    def enrolled_count(self):
        return self.enrollments.count()

    @property
    def chapter_count(self):
        return self.chapters.count()


class Chapter(models.Model):
    course = models.ForeignKey(
        Course,
        related_name='chapters',
        on_delete=models.CASCADE,
    )
    title = models.CharField(max_length=200)
    content = models.JSONField(default=dict, blank=True)
    is_public = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['order', 'created_at']
        db_table = 'chapters'

    def __str__(self):
        return f'{self.course.title} - {self.title}'


class Enrollment(models.Model):
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
    )
    course = models.ForeignKey(
        Course,
        related_name='enrollments',
        on_delete=models.CASCADE,
    )
    enrolled_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('student', 'course')
        db_table = 'enrollments'

    def __str__(self):
        return f'{self.student.email} enrolled in {self.course.title}'
