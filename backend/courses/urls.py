# backend/courses/urls.py

from django.urls import path
from . import views

urlpatterns = [
    # Course endpoints
    path('', views.course_list_create),                          # GET list, POST create
    path('<int:course_id>/', views.course_detail),               # GET, PUT, DELETE

    # Chapter endpoints
    path('<int:course_id>/chapters/', views.chapter_list_create),         # GET, POST
    path('<int:course_id>/chapters/<int:chapter_id>/', views.chapter_detail), # GET, PUT, DELETE

    # Enrollment endpoints
    path('<int:course_id>/enroll/', views.enroll_course),        # POST
    path('my/enrollments/', views.my_enrollments),               # GET
    path('my/courses/', views.my_courses),                       # GET
]
