"""URL routing for authentication endpoints."""

from django.urls import path

from apps.users.views import (
    LoginView,
    LogoutView,
    MeView,
    RegisterView,
    TokenRefreshAPIView,
)

urlpatterns = [
    path("register", RegisterView.as_view(), name="auth-register"),
    path("login", LoginView.as_view(), name="auth-login"),
    path("logout", LogoutView.as_view(), name="auth-logout"),
    path("me", MeView.as_view(), name="auth-me"),
    path("token/refresh", TokenRefreshAPIView.as_view(), name="auth-token-refresh"),
]
