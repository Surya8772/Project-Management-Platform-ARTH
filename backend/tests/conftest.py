"""Shared pytest fixtures for ARTH backend test suites."""

import pytest
from rest_framework.test import APIClient

from apps.users.models import User


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def create_user(db):
    counter = {"n": 0}

    def _make_user(*, email=None, name="Test User", password="StrongPassword!99"):
        counter["n"] += 1
        resolved_email = email or f"user{counter['n']}@example.com"
        return User.objects.create_user(email=resolved_email, name=name, password=password)

    return _make_user


@pytest.fixture
def auth_client(create_user):
    def _make_client(user=None):
        target = user or create_user()
        client = APIClient()
        client.force_authenticate(user=target)
        return client, target

    return _make_client
