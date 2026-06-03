# backend/users/urls.py

from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    path('register/', views.register_view, name='auth-register'),
    path('login/', views.login_view, name='auth-login'),
    path('me/', views.me_view, name='auth-me'),

    # Built-in JWT refresh endpoint
    # POST with refresh token → returns new access token
    path('token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
]