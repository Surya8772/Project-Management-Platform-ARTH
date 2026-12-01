"""Thin HTTP API views for authentication endpoints."""

from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.core.responses import success_response
from apps.users.serializers import (
    LoginSerializer,
    LogoutSerializer,
    RegisterSerializer,
    TokenRefreshInputSerializer,
    UserSerializer,
)
from apps.users.services import (
    authenticate_user,
    logout_user,
    refresh_access_token,
    register_user,
)


class RegisterView(APIView):
    """Register a new user account."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=RegisterSerializer, responses={201: UserSerializer})
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = register_user(**serializer.validated_data)
        return success_response(
            data=UserSerializer(user).data,
            message="Registration successful.",
            status_code=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    """Authenticate with email and password to receive JWT tokens."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=LoginSerializer)
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = authenticate_user(**serializer.validated_data)
        return success_response(
            data={
                "access": result["access"],
                "refresh": result["refresh"],
                "user": UserSerializer(result["user"]).data,
            },
            message="Login successful.",
            status_code=status.HTTP_200_OK,
        )


class TokenRefreshAPIView(APIView):
    """Issue a fresh short-lived access token from a valid refresh token."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=TokenRefreshInputSerializer)
    def post(self, request):
        serializer = TokenRefreshInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = refresh_access_token(refresh_token=serializer.validated_data["refresh"])
        return success_response(
            data=data,
            message="Token refreshed successfully.",
            status_code=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    """Blacklist the provided refresh token to end the session server-side."""

    permission_classes = [IsAuthenticated]

    @extend_schema(request=LogoutSerializer)
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        logout_user(refresh_token=serializer.validated_data["refresh"])
        return success_response(
            data=None,
            message="Logged out successfully.",
            status_code=status.HTTP_200_OK,
        )


class MeView(APIView):
    """Return the currently authenticated user's profile."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: UserSerializer})
    def get(self, request):
        return success_response(
            data=UserSerializer(request.user).data,
            message="User profile retrieved.",
            status_code=status.HTTP_200_OK,
        )
