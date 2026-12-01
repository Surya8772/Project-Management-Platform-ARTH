"""Thin HTTP API views for authentication endpoints."""

from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from apps.core.responses import success_response
from apps.core.schema import ErrorEnvelopeSerializer, envelope_serializer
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

    @extend_schema(
        tags=["Auth"],
        summary="Register a new user account",
        auth=[],
        request=RegisterSerializer,
        responses={
            201: envelope_serializer("RegisterSuccessResponse", UserSerializer()),
            400: ErrorEnvelopeSerializer,
            409: ErrorEnvelopeSerializer,
        },
    )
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

    @extend_schema(
        tags=["Auth"],
        summary="Authenticate user and issue JWT tokens",
        auth=[],
        request=LoginSerializer,
        responses={
            200: envelope_serializer(
                "LoginSuccessResponse",
                inline_serializer(
                    name="LoginData",
                    fields={
                        "access": serializers.CharField(),
                        "refresh": serializers.CharField(),
                        "user": UserSerializer(),
                    },
                ),
            ),
            400: ErrorEnvelopeSerializer,
            401: ErrorEnvelopeSerializer,
        },
    )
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

    @extend_schema(
        tags=["Auth"],
        summary="Refresh short-lived access token",
        auth=[],
        request=TokenRefreshInputSerializer,
        responses={
            200: envelope_serializer(
                "TokenRefreshSuccessResponse",
                inline_serializer(
                    name="TokenRefreshData",
                    fields={"access": serializers.CharField()},
                ),
            ),
            401: ErrorEnvelopeSerializer,
        },
    )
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

    @extend_schema(
        tags=["Auth"],
        summary="Logout and blacklist refresh token",
        request=LogoutSerializer,
        responses={
            200: envelope_serializer("LogoutSuccessResponse", serializers.JSONField(allow_null=True)),
            400: ErrorEnvelopeSerializer,
            401: ErrorEnvelopeSerializer,
        },
    )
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

    @extend_schema(
        tags=["Auth"],
        summary="Get authenticated user profile",
        responses={
            200: envelope_serializer("MeSuccessResponse", UserSerializer()),
            401: ErrorEnvelopeSerializer,
        },
    )
    def get(self, request):
        return success_response(
            data=UserSerializer(request.user).data,
            message="User profile retrieved.",
            status_code=status.HTTP_200_OK,
        )
