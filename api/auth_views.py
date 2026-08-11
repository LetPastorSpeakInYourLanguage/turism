"""
Session authentication for the Next.js app.

Deliberately Django's own session, not a token. Both apps sit behind one
domain, so the session cookie already reaches the API; it is `HttpOnly`, so
no script can read it, and staff keep the same login for `/admin/` and
`/manage/`. There is one user table and one way in.

The client's only obligation is CSRF: call `/auth/csrf/` once, then send the
token back as `X-CSRFToken` on every write.

Email is the identifier a visitor types. Django's `User` still wants a
username, so one is derived and never shown.
"""

import re

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth import login as django_login
from django.contrib.auth import logout as django_logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

User = get_user_model()


def _username_for(email: str) -> str:
    """A stable, unique username derived from the email. Never displayed --
    `Profile.display_name` is what a reader sees."""
    base = re.sub(r"[^\w.@+-]", "", email.split("@")[0])[:120] or "visitor"
    candidate, n = base, 1
    while User.objects.filter(username=candidate).exists():
        n += 1
        suffix = str(n)
        candidate = f"{base[: 150 - len(suffix)]}{suffix}"
    return candidate


def _session_payload(user):
    profile = user.profile
    return {
        "authenticated": True,
        "username": user.username,
        "email": user.email,
        "name": profile.name,
        "initials": profile.initials,
        "is_staff": user.is_staff,
    }


@api_view(["GET"])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf(request):
    """Sets the CSRF cookie and hands back the token to echo in the header."""
    return Response({"csrfToken": get_token(request)})


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    email = (request.data.get("email") or "").strip().lower()
    password = request.data.get("password") or ""
    display_name = (request.data.get("display_name") or "").strip()
    home_town = (request.data.get("home_town") or "").strip()

    errors = {}
    try:
        validate_email(email)
    except DjangoValidationError:
        errors["email"] = "That doesn't look like an email address."
    if email and User.objects.filter(email__iexact=email).exists():
        errors["email"] = "An account already uses that address. Try signing in."
    try:
        validate_password(password)
    except DjangoValidationError as exc:
        errors["password"] = list(exc.messages)
    if errors:
        return Response(errors, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        user = User.objects.create_user(
            username=_username_for(email), email=email, password=password
        )
        # The post_save signal in accounts.signals already made the profile.
        profile = user.profile
        profile.display_name = display_name
        profile.home_town = home_town
        profile.save(update_fields=["display_name", "home_town"])

    django_login(request, user)
    return Response(_session_payload(user), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request):
    email = (request.data.get("email") or "").strip().lower()
    password = request.data.get("password") or ""

    # `authenticate` matches on username; look the account up by email first
    # so the visitor never has to know a username exists.
    match = User.objects.filter(email__iexact=email).first()
    user = authenticate(request, username=match.username, password=password) if match else None

    if user is None:
        return Response(
            {"detail": "That email and password don't match an account."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    django_login(request, user)
    return Response(_session_payload(user))


@api_view(["POST"])
@permission_classes([AllowAny])
def logout_view(request):
    django_logout(request)
    return Response({"authenticated": False})
