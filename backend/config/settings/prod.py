"""Production settings with strict environment variable validation."""

from django.core.exceptions import ImproperlyConfigured
from .base import *  # noqa: F401, F403

DEBUG = False

if not SECRET_KEY or SECRET_KEY.startswith("dev-only-") or SECRET_KEY.startswith("replace-with-"):
    raise ImproperlyConfigured("SECRET_KEY must be set to a strong secret in production.")

if not DATABASES["default"]["PASSWORD"] or DATABASES["default"]["PASSWORD"].startswith("replace-with-"):
    raise ImproperlyConfigured("DB_PASSWORD must be set in production.")

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
