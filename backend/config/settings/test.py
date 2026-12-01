"""Test settings using fast in-memory SQLite unless TEST_USE_MYSQL=true."""

import os

from .base import *  # noqa: F401, F403

ALLOWED_HOSTS = list(set(ALLOWED_HOSTS) | {"testserver", "localhost", "127.0.0.1"})

if os.getenv("TEST_USE_MYSQL", "").lower() != "true":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": ":memory:",
        }
    }

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.MD5PasswordHasher",
]
