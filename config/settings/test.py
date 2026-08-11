from .base import *  # noqa: F401,F403

DEBUG = False
INSTALLED_APPS = [a for a in INSTALLED_APPS if a != "debug_toolbar"]  # noqa: F405
MIDDLEWARE = [m for m in MIDDLEWARE if "debug_toolbar" not in m]  # noqa: F405

PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

# Force the in-memory backend regardless of what .env has for real SMTP
# testing -- a test run must never dial out. django.core.mail.outbox is
# how tests assert a message was "sent".
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

# The manifest storage resolves `{% static %}` through `staticfiles.json`,
# which only exists after `collectstatic`. Tests render templates that link
# the design system, so without this every staff-page test fails on a
# missing manifest entry rather than on anything real.
STORAGES = {  # noqa: F405
    **STORAGES,  # noqa: F405
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
