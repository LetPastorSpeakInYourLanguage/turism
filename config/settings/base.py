"""
Base settings shared by all environments.

For more information on this file, see
https://docs.djangoproject.com/en/5.2/topics/settings/
"""

import os
import sys
from pathlib import Path

import environ

# config/settings/base.py -> config/settings -> config -> BASE_DIR
BASE_DIR = Path(__file__).resolve().parent.parent.parent

env = environ.Env(
    DEBUG=(bool, False),
)
env_file = BASE_DIR / ".env"
if env_file.exists():
    environ.Env.read_env(env_file)

SECRET_KEY = env(
    "DJANGO_SECRET_KEY",
    default="django-insecure-dev-only-change-me",
)
DEBUG = env.bool("DJANGO_DEBUG", default=False)
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=["localhost", "127.0.0.1"])

# ---------------------------------------------------------------------------
# GeoDjango on Windows: GDAL/GEOS/PROJ ship with the local PostgreSQL 18
# install, so point Django's ctypes loaders straight at those DLLs instead of
# requiring a separate OSGeo4W stack. Override via env vars if the PostgreSQL
# install path differs on another machine.
# ---------------------------------------------------------------------------
if sys.platform == "win32":
    _PG_BIN = Path(
        env(
            "GEODJANGO_WIN_LIB_DIR",
            default=r"C:\Program Files\PostgreSQL\18\bin",
        )
    )
    if _PG_BIN.exists():
        # Let Windows resolve transitive DLL deps (proj, sqlite3, etc.).
        os.add_dll_directory(str(_PG_BIN))
        os.environ["PATH"] = str(_PG_BIN) + os.pathsep + os.environ.get("PATH", "")

        def _find_dll(*patterns: str) -> str | None:
            for pattern in patterns:
                matches = sorted(_PG_BIN.glob(pattern))
                if matches:
                    return str(matches[0])
            return None

        _gdal_dll = _find_dll("libgdal-*.dll", "gdal*.dll")
        _geos_dll = _find_dll("libgeos_c*.dll", "geos_c*.dll")
        if _gdal_dll:
            GDAL_LIBRARY_PATH = env("GDAL_LIBRARY_PATH", default=_gdal_dll)
        if _geos_dll:
            GEOS_LIBRARY_PATH = env("GEOS_LIBRARY_PATH", default=_geos_dll)

# ---------------------------------------------------------------------------
# Applications
# ---------------------------------------------------------------------------
DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.gis",
    "django.contrib.humanize",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    "rest_framework_gis",
    "django_filters",
]

LOCAL_APPS = [
    "core",
    "geodata",
    "tourism",
    "ingest",
    "analysis",
    "accounts",
    "community",
    "portal",
    "api",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
                "core.context_processors.site_meta",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------
DATABASES = {
    "default": env.db(
        "DATABASE_URL",
        default="postgis://otc_app:otc_app_dev_pw@localhost:5432/otc_geoportal",
    )
}
DATABASES["default"]["ENGINE"] = "django.contrib.gis.db.backends.postgis"

# PostGIS's own extension needs a superuser to CREATE EXTENSION, which the
# app's DB role intentionally doesn't have -- so the test DB is cloned from
# a template that already has postgis/pg_trgm/unaccent/pgrouting installed
# (see README: "Running tests") rather than created from scratch per run.
_test_template = env("TEST_DB_TEMPLATE", default="")
if _test_template:
    DATABASES["default"]["TEST"] = {"TEMPLATE": _test_template}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# ---------------------------------------------------------------------------
# Internationalization — Afaan Oromo / Amharic / English
# ---------------------------------------------------------------------------
LANGUAGE_CODE = "en"
TIME_ZONE = "Africa/Addis_Ababa"
USE_I18N = True
USE_TZ = True

LANGUAGES = [
    ("en", "English"),
    ("om", "Afaan Oromoo"),
    ("am", "\u12a0\u121b\u122d\u129b"),
]
LOCALE_PATHS = [BASE_DIR / "locale"]

# ---------------------------------------------------------------------------
# Static / media
# ---------------------------------------------------------------------------
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_DIRS = [BASE_DIR / "static"] if (BASE_DIR / "static").exists() else []
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ---------------------------------------------------------------------------
# Mail
# ---------------------------------------------------------------------------
# Console by default -- dev prints the message instead of sending it, no
# credentials required. Set EMAIL_BACKEND (and the EMAIL_HOST_* pair) in
# .env to actually send, e.g. for testing against a real SMTP account.
EMAIL_BACKEND = env("EMAIL_BACKEND", default="django.core.mail.backends.console.EmailBackend")
EMAIL_HOST = env("EMAIL_HOST", default="smtp.gmail.com")
EMAIL_PORT = env.int("EMAIL_PORT", default=587)
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=True)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default=EMAIL_HOST_USER or "webmaster@localhost")

# Where the Next.js app lives, for links inside emails that Django itself
# doesn't render a page for (email verification, later password reset).
SITE_ORIGIN = env("SITE_ORIGIN", default="http://localhost:3000")

# ---------------------------------------------------------------------------
# DRF
# ---------------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_FILTER_BACKENDS": ["django_filters.rest_framework.DjangoFilterBackend"],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 50,
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.DjangoModelPermissionsOrAnonReadOnly"],
}

# ---------------------------------------------------------------------------
# Project-specific: East Shewa Zone bounding box (WGS84), used by the ingest
# pipeline as a plausibility check for uploaded geometry, and by the portal
# as the default map extent. Generous padding around the zone's admin
# boundary so legitimate edge-of-zone sites aren't rejected.
# ---------------------------------------------------------------------------
EAST_SHEWA_BBOX = (37.9, 7.1, 40.6, 9.6)  # (min_lon, min_lat, max_lon, max_lat)
DEFAULT_SRID = 4326
