"""API tests for Authentication module (register, login, JWT claims, refresh, logout, /me)."""

import jwt
import pytest
from django.conf import settings
from django.test import override_settings

from apps.users.models import User


@pytest.mark.django_db
class TestAuthenticationAPI:
    @override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.Argon2PasswordHasher"])
    def test_register_creates_argon2_user_and_hides_password(self, api_client):
        res = api_client.post(
            "/api/auth/register",
            {
                "name": "Alice Mercer",
                "email": "Alice@Example.com",
                "password": "StrongPassword!99",
            },
            format="json",
        )
        assert res.status_code == 201
        assert res.data["success"] is True
        assert res.data["data"]["email"] == "alice@example.com"
        assert "password" not in res.data["data"]

        user = User.objects.get(email="alice@example.com")
        assert user.password.startswith("argon2$")

    def test_register_duplicate_email_returns_409(self, api_client, create_user):
        create_user(email="dup@example.com", name="First")
        res = api_client.post(
            "/api/auth/register",
            {"name": "Second", "email": "DUP@example.com", "password": "StrongPassword!99"},
            format="json",
        )
        assert res.status_code == 409
        assert res.data["success"] is False

    def test_register_validation_errors_return_400(self, api_client):
        res = api_client.post(
            "/api/auth/register",
            {"name": "  ", "email": "not-an-email", "password": "123"},
            format="json",
        )
        assert res.status_code == 400
        assert res.data["success"] is False
        assert "errors" in res.data

    def test_login_success_and_jwt_claims(self, api_client, create_user):
        user = create_user(email="bob@example.com", name="Bob", password="StrongPassword!99")
        res = api_client.post(
            "/api/auth/login",
            {"email": "bob@example.com", "password": "StrongPassword!99"},
            format="json",
        )
        assert res.status_code == 200
        data = res.data["data"]
        assert "access" in data and "refresh" in data
        assert data["user"]["email"] == "bob@example.com"
        assert "password" not in data["user"]

        claims = jwt.decode(data["access"], settings.SECRET_KEY, algorithms=["HS256"])
        assert str(claims["user_id"]) == str(user.id)
        assert claims["sub"] == str(user.id)
        assert "exp" in claims and "iat" in claims
        assert "email" not in claims and "password" not in claims

    def test_login_wrong_password_returns_401(self, api_client, create_user):
        create_user(email="bob@example.com", password="StrongPassword!99")
        res = api_client.post(
            "/api/auth/login",
            {"email": "bob@example.com", "password": "WrongPassword!1"},
            format="json",
        )
        assert res.status_code == 401
        assert res.data["success"] is False

    def test_protected_endpoint_missing_invalid_expired_token_returns_401(self, api_client, create_user):
        user = create_user(email="carol@example.com")

        # Missing token
        assert api_client.get("/api/auth/me").status_code == 401

        # Invalid token
        api_client.credentials(HTTP_AUTHORIZATION="Bearer invalid.jwt.token")
        assert api_client.get("/api/auth/me").status_code == 401

        # Expired token
        expired = jwt.encode(
            {"token_type": "access", "user_id": user.id, "sub": str(user.id), "iat": 1000, "exp": 1001},
            settings.SECRET_KEY,
            algorithm="HS256",
        )
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {expired}")
        assert api_client.get("/api/auth/me").status_code == 401

    def test_me_refresh_and_logout_blacklists_refresh_token(self, api_client, create_user):
        create_user(email="dave@example.com", name="Dave", password="StrongPassword!99")
        login_res = api_client.post(
            "/api/auth/login",
            {"email": "dave@example.com", "password": "StrongPassword!99"},
            format="json",
        )
        access = login_res.data["data"]["access"]
        refresh = login_res.data["data"]["refresh"]

        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        me_res = api_client.get("/api/auth/me")
        assert me_res.status_code == 200
        assert me_res.data["data"]["email"] == "dave@example.com"

        ref_res = api_client.post("/api/auth/token/refresh", {"refresh": refresh}, format="json")
        assert ref_res.status_code == 200
        assert "access" in ref_res.data["data"]

        logout_res = api_client.post("/api/auth/logout", {"refresh": refresh}, format="json")
        assert logout_res.status_code == 200

        ref_after = api_client.post("/api/auth/token/refresh", {"refresh": refresh}, format="json")
        assert ref_after.status_code == 401
